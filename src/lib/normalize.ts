/** "  São Paulo " → "sao paulo". Used so tiny typing differences still count as an exact match. */
export function cityKey(city: string): string {
  return city
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function joinedKey(month: number | null, year: number | null): string | null {
  if (!month || !year) return null;
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function parseJoined(key: string | null): { month: number | null; year: number | null } {
  if (!key) return { month: null, year: null };
  const [y, m] = key.split("-").map(Number);
  return { month: m || null, year: y || null };
}

export function cleanInstagram(handle: string): string {
  const h = handle.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/.*$/, "").replace(/^@/, "");
  return h ? `@${h}` : "";
}

export function isEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
}
