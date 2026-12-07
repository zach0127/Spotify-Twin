"use client";
import { useEffect, useState } from "react";

/** Copy Link on desktop, the phone's own share sheet on mobile. */
export function ShareBox({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const [mobileShare, setMobileShare] = useState(false);
  const display = url.replace(/^https?:\/\//, "");

  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser-only capabilities after mount
    setMobileShare(coarse && typeof navigator.share === "function");
  }, []);

  async function onClick() {
    if (mobileShare) {
      try {
        await navigator.share({ title: "Find Your Audio Twin", text: "Find your audio twin from Spotify Wrapped 👯", url });
        return;
      } catch {
        // cancelled or failed: fall through to copying
      }
    }
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="share">
      <div className="input" aria-label="Site link">{display}</div>
      <button type="button" className="btn sm" style={{ height: 44 }} onClick={onClick}>
        {copied ? "Link Copied ✓" : mobileShare ? "Share Link" : "Copy Link"}
      </button>
    </div>
  );
}
