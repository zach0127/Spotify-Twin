"use client";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { MONTHS } from "@/lib/constants";
import { emptyTwin, type ReadResult, type SlideKind, type TwinData } from "@/lib/types";
import { UpIcon } from "../Icons";
import { Steps, Title } from "./Steps";

type Item = {
  id: string;
  name: string;
  size: number;
  url: string;
  blob: Blob;
  status: "added" | "uploading" | "reading" | "done" | "error";
  progress: number;
  result?: ReadResult;
  error?: string;
};

const MAX = 2;
const SLIDE_LABEL: Record<Exclude<SlideKind, "other">, string> = {
  audio_twin: "Audio twin slide",
  connected: "How you're connected",
};

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

/** Shrink big screenshots in the browser so uploads are quick and stay under the server limit. */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 3_500_000 && file.type !== "image/heic") return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), "image/jpeg", 0.88));
  } catch {
    return file;
  }
}

type Detail = { label: string; get: (t: Partial<TwinData>) => string | undefined; from: Exclude<SlideKind, "other"> };
const DETAILS: Detail[] = [
  { label: "Near", from: "audio_twin", get: (t) => (t.city ? [t.city, t.country].filter(Boolean).join(", ") : undefined) },
  { label: "Age", from: "audio_twin", get: (t) => (t.age ? String(t.age) : undefined) },
  { label: "Star sign", from: "audio_twin", get: (t) => t.starSign },
  { label: "Usually listens", from: "audio_twin", get: (t) => t.listens },
  { label: "Joined Spotify", from: "audio_twin", get: (t) => (t.joinedMonth && t.joinedYear ? `${MONTHS[t.joinedMonth - 1]} ${t.joinedYear}` : undefined) },
  { label: "Top genre", from: "connected", get: (t) => t.genre },
  { label: "In common", from: "connected", get: (t) => (t.artists?.length ? t.artists.join(", ") : undefined) },
];

export function Upload({ onDone, onManual }: { onDone: (twin: TwinData) => void; onManual: () => void }) {
  const [items, setItems] = useState<Item[]>([]);
  const [notice, setNotice] = useState("");
  const [drag, setDrag] = useState(false);
  const [running, setRunning] = useState(false);
  const [revealed, setRevealed] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const replaceId = useRef<string | null>(null);
  const xhrs = useRef(new Map<string, XMLHttpRequest>());

  const patch = (id: string, p: Partial<Item>) => setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)));

  const addFiles = useCallback(async (files: File[]) => {
    setNotice("");
    const replacing = replaceId.current;
    replaceId.current = null;
    const prepared = await Promise.all(
      files.map(async (f) => {
        const blob = await shrink(f);
        return { id: crypto.randomUUID(), name: f.name, size: f.size, url: URL.createObjectURL(blob), blob, status: "added" as const, progress: 0 };
      }),
    );
    setItems((list) => {
      let next = list;
      if (replacing) next = list.filter((it) => it.id !== replacing);
      const room = MAX - next.length;
      if (prepared.length > room) setNotice(room <= 0 ? "You already have 2 screenshots. Remove one to swap." : `Only ${MAX} screenshots fit. We kept the first ${room}.`);
      if (replacing) {
        const at = list.findIndex((it) => it.id === replacing);
        const copy = [...next];
        copy.splice(Math.max(0, at), 0, ...prepared.slice(0, Math.max(room, 0)));
        return copy;
      }
      return [...next, ...prepared.slice(0, Math.max(room, 0))];
    });
  }, []);

  const pick = (replace?: string) => {
    replaceId.current = replace ?? null;
    inputRef.current?.click();
  };

  const remove = (id: string) => {
    xhrs.current.get(id)?.abort();
    xhrs.current.delete(id);
    setItems((list) => list.filter((it) => it.id !== id));
    setNotice("");
  };

  function send(it: Item) {
    const xhr = new XMLHttpRequest();
    xhrs.current.set(it.id, xhr);
    patch(it.id, { status: "uploading", progress: 0, error: undefined });
    const fd = new FormData();
    fd.append("file", it.blob, it.name);
    fd.append("name", it.name);
    xhr.upload.onprogress = (e) => e.lengthComputable && patch(it.id, { progress: e.loaded / e.total });
    xhr.upload.onload = () => patch(it.id, { status: "reading", progress: 1 });
    xhr.onload = () => {
      xhrs.current.delete(it.id);
      let body: (ReadResult & { error?: string }) | null = null;
      try { body = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && body && !body.error) patch(it.id, { status: "done", result: body });
      else patch(it.id, { status: "error", error: body?.error || "Upload failed. Try again." });
    };
    xhr.onerror = () => { xhrs.current.delete(it.id); patch(it.id, { status: "error", error: "Connection problem. Try again." }); };
    xhr.open("POST", "/api/read");
    xhr.send(fd);
  }

  function next() {
    setRunning(true);
    setRevealed(0);
    setNotice("");
    items.filter((it) => it.status === "added" || it.status === "error").forEach(send);
  }

  // ----- derived state -----
  const busy = items.some((it) => it.status === "uploading" || it.status === "reading");
  const uploading = items.some((it) => it.status === "uploading");
  const allDone = items.length > 0 && items.every((it) => it.status === "done");
  const kinds = items.map((it) => it.result?.kind);
  const dupe = (i: number) => kinds[i] && kinds[i] !== "other" && kinds.indexOf(kinds[i]) !== i;
  const badIdx = items.findIndex((it, i) => it.status === "done" && (it.result!.kind === "other" || dupe(i)));
  const merged: Partial<TwinData> = Object.assign({}, ...items.filter((it) => it.result).map((it) => it.result!.twin));
  const found = new Set(kinds.filter(Boolean));
  const missing = (["audio_twin", "connected"] as const).filter((k) => !found.has(k));
  const failed = items.find((it) => it.status === "error");

  // Reveal detected details one by one while reading.
  const available = DETAILS.filter((d) => found.has(d.from)).length;
  useEffect(() => {
    if (!running || revealed >= available) return;
    const t = setTimeout(() => setRevealed((r) => r + 1), 320);
    return () => clearTimeout(t);
  }, [running, revealed, available]);

  // Once everything is read and revealed, continue or stop on a problem.
  const problem = !!failed || badIdx >= 0 || missing.length > 0;
  const finish = useEffectEvent(() => {
    setRunning(false); // so coming Back shows the added screenshots again
    onDone({ ...emptyTwin(), ...merged });
  });
  useEffect(() => {
    if (!running || busy) return;
    if (problem) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the upload run just finished
      setRunning(false);
      return;
    }
    if (allDone && revealed >= available) {
      const t = setTimeout(() => finish(), 700);
      return () => clearTimeout(t);
    }
  }, [running, busy, problem, allDone, revealed, available]);

  useEffect(() => () => xhrs.current.forEach((x) => x.abort()), []);

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      multiple
      hidden
      onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) addFiles(f); }}
    />
  );

  const dropProps = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setDrag(true); },
    onDragLeave: () => setDrag(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDrag(false);
      const f = Array.from(e.dataTransfer.files);
      if (f.length) addFiles(f);
    },
  };

  /* ---------------- reading ---------------- */
  if (running && !uploading && items.length && items.every((it) => it.status === "reading" || it.status === "done")) {
    const order = DETAILS.filter((d) => found.has(d.from));
    const rows = DETAILS.map((d) => {
      const rank = order.indexOf(d);
      return { d, isShown: rank >= 0 && rank < revealed, value: d.get(merged) };
    });
    const firstPending = rows.findIndex((r) => !r.isShown);
    const count = rows.filter((r) => r.isShown).length;
    return (
      <>
        <Steps step={1} />
        <Title main="Reading Your Screenshots." dim="This Takes a Few Seconds." />
        <div className="card">
          <div className="card-head"><span>AI is reading {items.length} screenshot{items.length > 1 ? "s" : ""}</span><span>About 10 seconds</span></div>
          <div className="reading">
            <div className="reading-thumbs">
              {items.map((it) => (
                <div className="rt" key={it.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.url} alt="" />
                  {it.status === "reading" && <span className="scan" />}
                </div>
              ))}
            </div>
            <div className="read-list" aria-live="polite">
              {rows.map((r, i) => (
                <div className="read-item" key={r.d.label}>
                  <span className={`tick ${r.isShown ? "" : i === firstPending ? "now" : "wait"}`}>{r.isShown ? "✓" : ""}</span>
                  <span className="k">{r.d.label}</span>
                  {r.isShown ? <span className="v">{r.value || "Not found"}</span> : i === firstPending ? <span className="v pending">Reading…</span> : <span className="skel" />}
                </div>
              ))}
            </div>
          </div>
          <div className="card-head" style={{ marginTop: 14, marginBottom: 8 }}><span>Found {count} of 7 details</span><span>{Math.round((count / 7) * 100)}%</span></div>
          <div className="meter" style={{ marginTop: 0 }}><span style={{ width: `${(count / 7) * 100}%` }} /></div>
        </div>
      </>
    );
  }

  /* ---------------- uploading ---------------- */
  if (running && uploading) {
    return (
      <>
        <Steps step={1} />
        <Title main="Uploading Your Screenshots." />
        <div className="card">
          <div className="card-head"><span>Uploading {items.length} screenshot{items.length > 1 ? "s" : ""}</span><span>Don&apos;t close this tab</span></div>
          <div className="files">
            {items.map((it) => (
              <div className="file" key={it.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="thumb" src={it.url} alt="" />
                <div className="file-main">
                  <div className="file-name">{it.name}</div>
                  {it.status === "uploading" ? (
                    <>
                      <div className="meter"><span style={{ width: `${Math.round(it.progress * 100)}%` }} /></div>
                      <div className="file-sub">{mb(it.size * it.progress)} of {mb(it.size)} · {Math.round(it.progress * 100)}%</div>
                    </>
                  ) : (
                    <div className="file-sub">Uploaded · {mb(it.size)}</div>
                  )}
                </div>
                {it.status === "uploading" ? (
                  <button className="icon-btn" aria-label={`Cancel upload of ${it.name}`} onClick={() => { remove(it.id); setRunning(false); }}>×</button>
                ) : (
                  <span className="ok">✓</span>
                )}
              </div>
            ))}
          </div>
        </div>
        <button className="btn ghost full" onClick={() => { items.forEach((it) => it.status === "uploading" && remove(it.id)); setRunning(false); }}>Cancel Upload</button>
      </>
    );
  }

  /* ---------------- empty ---------------- */
  if (!items.length) {
    return (
      <>
        {fileInput}
        <Steps step={1} back="/" />
        <Title main="Upload Your Screenshots." dim="We Need These Two." />
        <div className={`card dashed${drag ? " drag" : ""}`} {...dropProps}>
          <div className="samples">
            <div className="sample">
              <div className="sample-phone">
                <span className="num">1</span>
                <span className="ring">∞</span>
                <span className="t">Your audio twin is close to</span>
                <span className="bar" style={{ width: "80%" }} />
                <div className="grid">
                  <span className="bar" /><span className="bar" /><span className="bar" /><span className="bar" />
                </div>
              </div>
              <div className="sample-name">Audio twin slide</div>
              <div className="sample-sub">City, age, star sign, when they listen</div>
            </div>
            <div className="sample">
              <div className="sample-phone">
                <span className="num">2</span>
                <span className="t" style={{ fontSize: 7 }}>How you&apos;re connected</span>
                <span className="ring">∞</span>
                <span className="bar" style={{ width: "90%" }} />
                <span className="bar" style={{ width: "90%" }} />
                <span className="bar" style={{ width: "70%" }} />
              </div>
              <div className="sample-name">How you&apos;re connected</div>
              <div className="sample-sub">Shared artists and top genre</div>
            </div>
          </div>
          <div className="drop-cta">
            <span className="up"><UpIcon /></span>
            <span>Drag both screenshots here</span>
          </div>
          <button className="btn full" onClick={() => pick()}>Add Screenshots</button>
        </div>
        {notice && <p className="inline-error center">{notice}</p>}
        <p className="link-row">No screenshots? <button className="link" onClick={onManual}>Enter Info Manually</button></p>
      </>
    );
  }

  /* ---------------- ready / missing / wrong ---------------- */
  const hasRead = items.some((it) => it.status === "done");
  const showMissing = hasRead && !busy && items.length < MAX && missing.length > 0 && badIdx < 0;
  const bad = badIdx >= 0 ? items[badIdx] : null;
  const title = showMissing ? "Missing Screenshot." : "Upload Your Screenshots.";

  return (
    <>
      {fileInput}
      <Steps step={1} back="/" />
      <Title main={title} dim={bad ? "We Need These Two." : undefined} />
      {bad && (
        <div className="banner error" role="alert">
          <span className="badge">!</span>
          <div>
            <div className="card-title">One Screenshot Isn&apos;t Right</div>
            <div className="small" style={{ marginTop: 4 }}>{bad.name} isn&apos;t one of the twin slides. Replace it to continue.</div>
          </div>
        </div>
      )}
      {failed && !bad && (
        <div className="banner error" role="alert">
          <span className="badge">!</span>
          <div>
            <div className="card-title">Something Went Wrong</div>
            <div className="small" style={{ marginTop: 4 }}>{failed.error}</div>
          </div>
        </div>
      )}
      <div className={`card${drag ? " drag" : ""}`} {...dropProps}>
        <div className="card-head">
          <span>{items.length} of {MAX} {hasRead ? "uploaded" : "added"}</span>
          <span>{items.length === MAX ? "Max 2 · remove one to swap" : "Max 2"}</span>
        </div>
        <div className="files">
          {items.map((it, i) => {
            const isBad = i === badIdx;
            const kind = it.result?.kind;
            const sub = isBad
              ? dupe(i) ? "Same slide as the other one" : it.result!.note
              : it.status === "error" ? it.error
              : kind && kind !== "other" ? `Read: ${SLIDE_LABEL[kind].toLowerCase()} ✓`
              : mb(it.size);
            return (
              <div className={`file${isBad ? " bad" : ""}`} key={it.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="thumb" src={it.url} alt="" />
                <div className="file-main">
                  <div className="file-name">{it.name}</div>
                  <div className={`file-sub${isBad || it.status === "error" ? " bad" : ""}`}>{sub}</div>
                </div>
                {isBad ? (
                  <button className="btn sm" onClick={() => pick(it.id)}>Replace</button>
                ) : it.status === "done" && hasRead && badIdx >= 0 ? (
                  <span className="ok">✓</span>
                ) : (
                  <button className="icon-btn" aria-label={`Remove ${it.name}`} onClick={() => remove(it.id)}>×</button>
                )}
              </div>
            );
          })}
          {items.length < MAX && (
            <div className={`file${showMissing ? " missing" : ""}`} style={showMissing ? undefined : { border: "1.5px dashed #3a3a3a", background: "transparent" }}>
              <span className="miss-num" style={showMissing ? undefined : { color: "var(--ink-2)" }}>{items.length + 1}</span>
              <div className="file-main">
                <div className="file-name" style={{ whiteSpace: "normal" }}>
                  {showMissing ? `“${SLIDE_LABEL[missing[0]]}” slide missing` : "Add your second screenshot"}
                </div>
                <div className="file-sub">Drop it here or choose a file</div>
              </div>
              <button className="btn sm" onClick={() => pick()}>Add Screenshot</button>
            </div>
          )}
        </div>
      </div>
      {notice && <p className="inline-error center">{notice}</p>}
      {!bad && !showMissing && items.length === MAX && (
        <button className="btn full" onClick={next} disabled={busy}>
          {failed ? "Try Again →" : "Next →"}
        </button>
      )}
      <p className="link-row"><button className="link" onClick={onManual}>Enter Info Manually Instead</button></p>
    </>
  );
}
