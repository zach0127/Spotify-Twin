import "server-only";
import { isDemo } from "./db";

/** How close two places must be to count as the same area. Wrapped says "close to <City>". */
export const MATCH_RADIUS_MILES = 50;
const RADIUS_KM = MATCH_RADIUS_MILES * 1.609;

export type Point = { lat: number; lng: number };

// A few places so demo mode can show nearby-city matching without the internet.
const DEMO: Record<string, Point> = {
  "stockholm|sweden": { lat: 59.33, lng: 18.07 },
  "uppsala|sweden": { lat: 59.86, lng: 17.64 },
  "new york|united states": { lat: 40.71, lng: -74.01 },
  "brooklyn|united states": { lat: 40.65, lng: -73.95 },
  "jersey city|united states": { lat: 40.73, lng: -74.08 },
  "san francisco|united states": { lat: 37.77, lng: -122.42 },
  "oakland|united states": { lat: 37.8, lng: -122.27 },
  "los angeles|united states": { lat: 34.05, lng: -118.24 },
};

/**
 * Turn "City" + "Country" into map coordinates using Open-Meteo's free geocoder (no key needed).
 * Returns null if the place can't be found, in which case matching falls back to the exact city name.
 */
export async function geocode(city: string, country: string): Promise<Point | null> {
  const name = city.trim();
  if (!name) return null;
  if (isDemo()) return DEMO[`${name.toLowerCase()}|${country.toLowerCase()}`] ?? null;
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&format=json&name=${encodeURIComponent(name)}`;
    const res = await fetch(url, { next: { revalidate: 60 * 60 * 24 * 30 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      results?: { latitude: number; longitude: number; country?: string; population?: number }[];
    };
    const all = json.results ?? [];
    const inCountry = all.filter((r) => (r.country ?? "").toLowerCase() === country.toLowerCase());
    const pool = inCountry.length ? inCountry : [];
    if (!pool.length) return null;
    // Same name can exist many times in one country (e.g. Springfield): take the biggest.
    const best = pool.reduce((a, b) => ((b.population ?? 0) > (a.population ?? 0) ? b : a));
    return { lat: best.latitude, lng: best.longitude };
  } catch {
    return null;
  }
}

export function distanceKm(a: Point, b: Point): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function isNearby(a: Point, b: Point): boolean {
  return distanceKm(a, b) <= RADIUS_KM;
}
