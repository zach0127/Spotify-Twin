"use client";
import { useState } from "react";
import { CopyIcon } from "./Icons";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <>
      <button
        type="button"
        className="copy-btn"
        aria-label={`Copy ${label}`}
        onClick={async () => {
          await navigator.clipboard.writeText(value).catch(() => {});
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        }}
      >
        {done ? "✓" : <CopyIcon />}
      </button>
      {done && <div className="toast" role="status">{label} copied</div>}
    </>
  );
}
