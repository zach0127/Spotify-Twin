import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { canonicalCountry, canonicalStarSign, LISTEN_TIMES, MONTHS } from "./constants";
import type { ReadResult, TwinData } from "./types";

const SlideSchema = z.object({
  kind: z.enum(["audio_twin", "connected", "other"]),
  note: z.string(),
  city: z.string().nullable(),
  country: z.string().nullable(),
  age: z.number().int().nullable(),
  star_sign: z.string().nullable(),
  usually_listens: z.string().nullable(),
  joined_month: z.string().nullable(),
  joined_year: z.number().int().nullable(),
  shared_genre: z.string().nullable(),
  shared_artists: z.array(z.string()),
});

const PROMPT = `You are reading one screenshot that someone uploaded to a site that helps people find their Spotify Wrapped "audio twin".

Decide which kind of screenshot it is:
- "audio_twin": the Wrapped slide that says "Your audio twin is close to <City, Country>" and lists the twin's Age, Star sign, Usually listens (a time of day) and Joined Spotify (month and year).
- "connected": the Wrapped slide titled "How you're connected" that names linked or shared artists, the number of shared top artists, and a shared top genre.
- "other": anything else (another Wrapped slide, a random photo, a different app).

Fill in only what is visibly written on the screenshot; use null (or an empty list) for anything not shown. Never guess.
- city / country: split the location, e.g. "Stockholm, Sweden" → city "Stockholm", country "Sweden". Use the English country name.
- age: a whole number.
- star_sign: the English zodiac name, e.g. "Cancer".
- usually_listens: map to one of ${LISTEN_TIMES.join(", ")} when it clearly fits, otherwise copy the words shown.
- joined_month: the English month name, e.g. "September". joined_year: e.g. 2012.
- shared_genre: the shared top genre, e.g. "Art Pop".
- shared_artists: every artist name the slide says you have in common, in the order shown.
- note: for "other", a short phrase saying what it looks like, e.g. "Looks like a Top Songs slide" or "Not a Spotify Wrapped screenshot". For the twin slides, an empty string.`;

let client: Anthropic | null = null;

export async function readScreenshot(imageBase64: string, mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif"): Promise<ReadResult> {
  client ??= new Anthropic();
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 4000,
    output_config: { effort: "low", format: betaZodOutputFormat(SlideSchema) },
    // If the main model declines, the API quietly retries on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: imageBase64 } },
          { type: "text", text: PROMPT },
        ],
      },
    ],
  });

  const out = response.stop_reason === "refusal" ? null : response.parsed_output;
  if (!out) return { kind: "other", note: "We couldn't read this image", twin: {} };

  const twin: Partial<TwinData> = {};
  if (out.kind === "audio_twin") {
    if (out.city) twin.city = out.city.trim();
    const country = canonicalCountry(out.country);
    if (country) twin.country = country;
    if (out.age && out.age > 0 && out.age < 120) twin.age = out.age;
    const sign = canonicalStarSign(out.star_sign);
    if (sign) twin.starSign = sign;
    if (out.usually_listens) twin.listens = out.usually_listens.trim();
    const monthIdx = MONTHS.findIndex((m) => m.toLowerCase() === (out.joined_month ?? "").trim().toLowerCase());
    if (monthIdx >= 0) twin.joinedMonth = monthIdx + 1;
    if (out.joined_year && out.joined_year >= 2006) twin.joinedYear = out.joined_year;
  } else if (out.kind === "connected") {
    if (out.shared_genre) twin.genre = out.shared_genre.trim();
    twin.artists = out.shared_artists.map((a) => a.trim()).filter(Boolean).slice(0, 10);
  }
  return { kind: out.kind, note: out.kind === "other" ? out.note || "Not one of the twin slides" : "", twin };
}

/** Fake reader for DEMO_MODE: decides by file name so every screen can be tried without an API key. */
export function demoRead(fileName: string): ReadResult {
  const n = fileName.toLowerCase();
  if (n.includes("wrong") || n.includes("song")) return { kind: "other", note: "Looks like a Top Songs slide", twin: {} };
  if (n.includes("connect")) {
    return { kind: "connected", note: "", twin: { genre: "Art Pop", artists: ["Oklou", "Luigi Tozzi"] } };
  }
  return {
    kind: "audio_twin",
    note: "",
    twin: { city: "Stockholm", country: "Sweden", age: 28, starSign: "Cancer", listens: "Afternoon", joinedMonth: 9, joinedYear: 2012 },
  };
}
