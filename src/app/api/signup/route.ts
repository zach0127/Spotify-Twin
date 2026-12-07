import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { COUNTRIES, STAR_SIGNS } from "@/lib/constants";
import { getStore } from "@/lib/db";
import { sendMatchFound, sendStatusLink } from "@/lib/email";
import { geocode } from "@/lib/geo";
import { findTwin } from "@/lib/match";
import { cityKey, cleanInstagram, isEmail, joinedKey } from "@/lib/normalize";
import { allow, clientIp } from "@/lib/ratelimit";

const month = z.number().int().min(1).max(12).nullable();
const year = z.number().int().min(2006).max(2100).nullable();
const sign = z.enum(STAR_SIGNS);
const country = z.enum(COUNTRIES);

const Body = z.object({
  twin: z.object({
    city: z.string().trim().min(1).max(80),
    country,
    age: z.number().int().min(10).max(110),
    starSign: sign,
    listens: z.string().max(40).default(""),
    joinedMonth: month,
    joinedYear: year,
    genre: z.string().max(60).default(""),
    artists: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
  }),
  self: z.object({
    name: z.string().trim().max(60).default(""),
    starSign: sign,
    city: z.string().trim().min(1).max(80),
    country,
    age: z.number().int().min(10).max(110),
    joinedMonth: month,
    joinedYear: year,
    email: z.string().trim().max(200).refine(isEmail),
    instagram: z.string().trim().max(80).default(""),
    consent: z.literal(true),
  }),
});

export async function POST(req: Request) {
  try {
    return await handle(req);
  } catch (err) {
    console.error("signup failed:", err);
    return NextResponse.json(
      { error: "We couldn't save your details right now. Please try again in a minute." },
      { status: 500 },
    );
  }
}

async function handle(req: Request) {
  if (!allow(`signup:${clientIp(req)}`, 10, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many sign-ups from here. Try again later." }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Some details are missing or invalid.", issues: parsed.error.issues }, { status: 400 });
  }
  const { twin, self } = parsed.data;
  const email = self.email.toLowerCase();
  const store = getStore();

  // Already signed up with this email: don't overwrite anything (no one can hijack an entry
  // by typing someone else's email). Just resend their own status link to that inbox.
  const existing = await store.personByEmail(email);
  if (existing) {
    await sendStatusLink(existing);
    // No token here: showing it would let anyone see a stranger's status page by typing their email.
    return NextResponse.json({ status: "waiting", existing: true });
  }

  const [selfPoint, twinPoint] = await Promise.all([geocode(self.city, self.country), geocode(twin.city, twin.country)]);

  const person = await store.insertPerson({
    token: randomBytes(24).toString("base64url"),
    email,
    name: self.name || null,
    instagram: cleanInstagram(self.instagram) || null,
    consent: true,
    self_star_sign: self.starSign,
    self_city: self.city,
    self_city_key: cityKey(self.city),
    self_country: self.country,
    self_age: self.age,
    self_joined: joinedKey(self.joinedMonth, self.joinedYear),
    self_lat: selfPoint?.lat ?? null,
    self_lng: selfPoint?.lng ?? null,
    twin_star_sign: twin.starSign,
    twin_city: twin.city,
    twin_city_key: cityKey(twin.city),
    twin_country: twin.country,
    twin_age: twin.age,
    twin_joined: joinedKey(twin.joinedMonth, twin.joinedYear),
    twin_lat: twinPoint?.lat ?? null,
    twin_lng: twinPoint?.lng ?? null,
    twin_listens: twin.listens || null,
    twin_genre: twin.genre || null,
    twin_artists: twin.artists,
  });

  await sendStatusLink(person);

  const found = await findTwin(person);
  if (found) {
    await Promise.all([sendMatchFound(person, found.twin), sendMatchFound(found.twin, person)]);
    return NextResponse.json({ status: "matched", token: person.token });
  }
  return NextResponse.json({ status: "waiting", token: person.token });
}
