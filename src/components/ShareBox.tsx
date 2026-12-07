"use client";
import { useEffect, useState } from "react";

/** Copy Link on desktop, the phone's own share sheet on mobile. `copyOnly` always copies (for private links). */
export function ShareBox({ url, copyOnly = false, compact = false }: { url: string; copyOnly?: boolean; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [mobileShare, setMobileShare] = useState(false);
  const display = url.replace(/^https?:\/\//, "");

  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser-only capabilities after mount
    setMobileShare(coarse && typeof navigator.share === "function");
  }, []);

  async function onClick() {
    if (mobileShare && !copyOnly) {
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
    <div className={compact ? "share compact" : "share"}>
      <div className="input" aria-label={copyOnly ? "Your status link" : "Site link"}><span className="ellipsis">{display}</span></div>
      <button type="button" className="btn sm" style={{ height: 44 }} onClick={onClick}>
        {copied ? (compact ? "Copied ✓" : "Link Copied ✓") : mobileShare && !copyOnly ? (compact ? "Share" : "Share Link") : (compact ? "Copy" : "Copy Link")}
      </button>
    </div>
  );
}
