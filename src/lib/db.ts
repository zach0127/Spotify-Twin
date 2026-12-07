import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type Person = {
  id: string;
  created_at: string;
  token: string;
  email: string;
  name: string | null;
  instagram: string | null;
  consent: boolean;
  unsubscribed: boolean;
  self_star_sign: string;
  self_city: string;
  self_city_key: string;
  self_country: string;
  self_age: number;
  self_joined: string | null;
  twin_star_sign: string;
  twin_city: string;
  twin_city_key: string;
  twin_country: string;
  twin_age: number;
  twin_joined: string | null;
  twin_listens: string | null;
  twin_genre: string | null;
  twin_artists: string[];
};

export type NewPerson = Omit<Person, "id" | "created_at" | "unsubscribed">;

export type Match = {
  id: string;
  created_at: string;
  person_a: string;
  person_b: string;
  status: "active" | "reported";
  reported_by: string | null;
};

export interface Store {
  insertPerson(p: NewPerson): Promise<Person>;
  personByToken(token: string): Promise<Person | null>;
  personByEmail(email: string): Promise<Person | null>;
  personById(id: string): Promise<Person | null>;
  /** People whose own profile exactly equals the given twin description. */
  peopleWithSelf(q: { cityKey: string; country: string; age: number; starSign: string }): Promise<Person[]>;
  matchesFor(personId: string): Promise<Match[]>;
  insertMatch(a: string, b: string): Promise<Match>;
  reportMatch(matchId: string, by: string): Promise<void>;
  setUnsubscribed(personId: string): Promise<void>;
  deletePerson(personId: string): Promise<void>;
}

/* ---------------- Supabase (real database) ---------------- */

class SupabaseStore implements Store {
  constructor(private db: SupabaseClient) {}

  private one<T>(res: { data: T | null; error: { message: string } | null }): T | null {
    if (res.error) throw new Error(res.error.message);
    return res.data;
  }

  async insertPerson(p: NewPerson) {
    return this.one(await this.db.from("people").insert(p).select().single<Person>())!;
  }
  async personByToken(token: string) {
    return this.one(await this.db.from("people").select().eq("token", token).maybeSingle<Person>());
  }
  async personByEmail(email: string) {
    return this.one(await this.db.from("people").select().eq("email", email).maybeSingle<Person>());
  }
  async personById(id: string) {
    return this.one(await this.db.from("people").select().eq("id", id).maybeSingle<Person>());
  }
  async peopleWithSelf(q: { cityKey: string; country: string; age: number; starSign: string }) {
    const res = await this.db
      .from("people")
      .select()
      .eq("self_city_key", q.cityKey)
      .eq("self_country", q.country)
      .eq("self_age", q.age)
      .eq("self_star_sign", q.starSign)
      .limit(200);
    return (this.one(res) as Person[] | null) ?? [];
  }
  async matchesFor(personId: string) {
    const res = await this.db
      .from("matches")
      .select()
      .or(`person_a.eq.${personId},person_b.eq.${personId}`)
      .order("created_at", { ascending: false });
    return (this.one(res) as Match[] | null) ?? [];
  }
  async insertMatch(a: string, b: string) {
    return this.one(await this.db.from("matches").insert({ person_a: a, person_b: b }).select().single<Match>())!;
  }
  async reportMatch(matchId: string, by: string) {
    this.one(await this.db.from("matches").update({ status: "reported", reported_by: by }).eq("id", matchId));
  }
  async setUnsubscribed(personId: string) {
    this.one(await this.db.from("people").update({ unsubscribed: true }).eq("id", personId));
  }
  async deletePerson(personId: string) {
    this.one(await this.db.from("people").delete().eq("id", personId));
  }
}

/* ---------------- In-memory (DEMO_MODE only, for trying the app without accounts) ---------------- */

type Mem = { people: Person[]; matches: Match[] };
const g = globalThis as unknown as { __twinMem?: Mem };

class MemoryStore implements Store {
  private get m(): Mem {
    g.__twinMem ??= { people: [], matches: [] };
    return g.__twinMem;
  }
  async insertPerson(p: NewPerson) {
    if (this.m.people.some((x) => x.email === p.email)) throw new Error("duplicate email");
    const row: Person = { ...p, id: crypto.randomUUID(), created_at: new Date().toISOString(), unsubscribed: false };
    this.m.people.push(row);
    return row;
  }
  async personByToken(token: string) { return this.m.people.find((p) => p.token === token) ?? null; }
  async personByEmail(email: string) { return this.m.people.find((p) => p.email === email) ?? null; }
  async personById(id: string) { return this.m.people.find((p) => p.id === id) ?? null; }
  async peopleWithSelf(q: { cityKey: string; country: string; age: number; starSign: string }) {
    return this.m.people.filter(
      (p) => p.self_city_key === q.cityKey && p.self_country === q.country && p.self_age === q.age && p.self_star_sign === q.starSign,
    );
  }
  async matchesFor(personId: string) {
    return this.m.matches
      .filter((x) => x.person_a === personId || x.person_b === personId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  async insertMatch(a: string, b: string) {
    const row: Match = { id: crypto.randomUUID(), created_at: new Date().toISOString(), person_a: a, person_b: b, status: "active", reported_by: null };
    this.m.matches.push(row);
    return row;
  }
  async reportMatch(matchId: string, by: string) {
    const x = this.m.matches.find((mm) => mm.id === matchId);
    if (x) { x.status = "reported"; x.reported_by = by; }
  }
  async setUnsubscribed(personId: string) {
    const p = this.m.people.find((x) => x.id === personId);
    if (p) p.unsubscribed = true;
  }
  async deletePerson(personId: string) {
    this.m.people = this.m.people.filter((p) => p.id !== personId);
    this.m.matches = this.m.matches.filter((x) => x.person_a !== personId && x.person_b !== personId);
  }
}

export const isDemo = () => process.env.DEMO_MODE === "1";

let store: Store | null = null;
export function getStore(): Store {
  if (store) return store;
  if (isDemo()) {
    store = new MemoryStore();
  } else {
    // Accept the URL with or without a trailing "/rest/v1/" (Supabase shows it both ways).
    const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
    const key = process.env.SUPABASE_SECRET_KEY?.trim();
    if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY must be set (see README).");
    store = new SupabaseStore(createClient(url, key, { auth: { persistSession: false } }));
  }
  return store;
}
