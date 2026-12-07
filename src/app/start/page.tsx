import type { Metadata } from "next";
import { Flow } from "@/components/flow/Flow";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = { title: "Upload Your Screenshots · Find Your Spotify Twin" };

export default function Start() {
  return (
    <main className="page">
      <Flow shareUrl={siteUrl()} />
    </main>
  );
}
