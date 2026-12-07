import "server-only";

export type Artist = { name: string; photo: string | null };

/** Artist photos come from Deezer's free public search (no account or key needed). */
async function photoFor(name: string): Promise<string | null> {
  try {
    const res = await fetch(`https://api.deezer.com/search/artist?limit=1&q=${encodeURIComponent(name)}`, {
      next: { revalidate: 60 * 60 * 24 * 7 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { name: string; picture_medium?: string }[] };
    const hit = json.data?.[0];
    if (!hit?.picture_medium || hit.picture_medium.includes("/artist//")) return null;
    return hit.picture_medium;
  } catch {
    return null;
  }
}

export async function withPhotos(names: string[]): Promise<Artist[]> {
  return Promise.all(names.slice(0, 6).map(async (name) => ({ name, photo: await photoFor(name) })));
}
