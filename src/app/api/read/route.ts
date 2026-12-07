import { NextResponse } from "next/server";
import { demoRead, readScreenshot } from "@/lib/ai";
import { isDemo } from "@/lib/db";
import { allow, clientIp } from "@/lib/ratelimit";

export const maxDuration = 60;

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type ImageType = (typeof TYPES)[number];

export async function POST(req: Request) {
  if (!allow(`read:${clientIp(req)}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many uploads. Try again in a bit." }, { status: 429 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No image received." }, { status: 400 });
  if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: "That image is too big (max 4 MB)." }, { status: 413 });
  if (!TYPES.includes(file.type as ImageType)) {
    return NextResponse.json({ kind: "other", note: "That file isn't an image", twin: {} });
  }

  if (isDemo()) {
    await new Promise((r) => setTimeout(r, 1200));
    return NextResponse.json(demoRead(form?.get("name")?.toString() || file.name));
  }

  try {
    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    const result = await readScreenshot(data, file.type as ImageType);
    return NextResponse.json(result);
  } catch (err) {
    console.error("readScreenshot failed", err);
    return NextResponse.json({ error: "We couldn't read that screenshot right now. Please try again." }, { status: 502 });
  }
}
