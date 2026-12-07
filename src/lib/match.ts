import "server-only";
import { getStore, type Match, type Person } from "./db";
import { isNearby } from "./geo";

/** Location: within MATCH_RADIUS_MILES when both places were found on the map, otherwise the exact same city. */
function sameArea(twinOf: Person, self: Person): boolean {
  if (twinOf.twin_lat != null && twinOf.twin_lng != null && self.self_lat != null && self.self_lng != null) {
    return isNearby({ lat: twinOf.twin_lat, lng: twinOf.twin_lng }, { lat: self.self_lat, lng: self.self_lng });
  }
  return twinOf.twin_city_key === self.self_city_key && twinOf.twin_country === self.self_country;
}

/**
 * Matching, both ways:
 *  - A's twin slide must describe B (same area, exact age, exact star sign, and exact joined month if B gave one), and
 *  - B's twin slide must describe A.
 */
function describes(twinOf: Person, self: Person): boolean {
  if (!sameArea(twinOf, self)) return false;
  if (twinOf.twin_age !== self.self_age) return false;
  if (twinOf.twin_star_sign !== self.self_star_sign) return false;
  if (self.self_joined && twinOf.twin_joined && self.self_joined !== twinOf.twin_joined) return false;
  return true;
}

export function activeMatch(matches: Match[]): Match | null {
  return matches.find((m) => m.status === "active") ?? null;
}

export function otherId(m: Match, me: string) {
  return m.person_a === me ? m.person_b : m.person_a;
}

/** Look for a twin for this person. Returns the new match and the twin, or null. */
export async function findTwin(me: Person): Promise<{ match: Match; twin: Person } | null> {
  const store = getStore();
  const mine = await store.matchesFor(me.id);
  if (activeMatch(mine)) return null;
  const pastIds = new Set(mine.map((m) => otherId(m, me.id)));

  const candidates = await store.peopleWithSelf({
    age: me.twin_age,
    starSign: me.twin_star_sign,
  });

  for (const c of candidates) {
    if (c.id === me.id || c.email === me.email || pastIds.has(c.id)) continue;
    if (!describes(me, c) || !describes(c, me)) continue;
    const theirs = await store.matchesFor(c.id);
    if (activeMatch(theirs)) continue;
    const match = await store.insertMatch(me.id, c.id);
    return { match, twin: c };
  }
  return null;
}
