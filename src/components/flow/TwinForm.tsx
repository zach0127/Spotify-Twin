"use client";
import { useState } from "react";
import { COUNTRIES, JOIN_YEARS, LISTEN_TIMES, MONTHS, STAR_SIGNS } from "@/lib/constants";
import type { TwinData } from "@/lib/types";
import { PencilIcon } from "../Icons";

type Key = "near" | "age" | "starSign" | "listens" | "joined" | "genre" | "artists";
export type TwinErrors = Partial<Record<Key, string>>;

const LABELS: Record<Key, string> = {
  near: "Near", age: "Age", starSign: "Star sign", listens: "Usually listens",
  joined: "Joined Spotify", genre: "Top genre", artists: "In common",
};
const ORDER: Key[] = ["near", "age", "starSign", "listens", "joined", "genre", "artists"];

export function validateTwin(t: TwinData, mode: "confirm" | "manual" = "confirm"): TwinErrors {
  const e: TwinErrors = {};
  if (mode === "manual") {
    // Typing it in by hand: every field on the slides is required.
    if (!t.listens) e.listens = "Required";
    if (!t.joinedMonth || !t.joinedYear) e.joined = !t.joinedMonth && !t.joinedYear ? "Required" : "Pick month and year";
    if (!t.genre.trim()) e.genre = "Required";
    if (!t.artists.length) e.artists = "Add at least one artist";
  }
  if (!t.city.trim() || !t.country) e.near = !t.city.trim() ? "Add the city" : "Pick the country";
  if (!t.age || t.age < 10 || t.age > 110) e.age = "Required";
  if (!t.starSign) e.starSign = "Required";
  if ((t.joinedMonth && !t.joinedYear) || (!t.joinedMonth && t.joinedYear)) e.joined = "Pick month and year";
  return e;
}

export function display(t: TwinData, k: Key): string {
  switch (k) {
    case "near": return [t.city, t.country].filter(Boolean).join(", ");
    case "age": return t.age ? String(t.age) : "";
    case "starSign": return t.starSign;
    case "listens": return t.listens;
    case "joined": return t.joinedMonth && t.joinedYear ? `${MONTHS[t.joinedMonth - 1]} ${t.joinedYear}` : "";
    case "genre": return t.genre;
    case "artists": return t.artists.join(", ");
  }
}

export function TwinForm({
  value, onChange, mode, original, errors,
}: {
  value: TwinData;
  onChange: (t: TwinData) => void;
  mode: "confirm" | "manual";
  original?: TwinData;
  errors: TwinErrors;
}) {
  // In confirm mode, rows start as read-only text with a pencil; empty or invalid rows open automatically.
  const [editing, setEditing] = useState<Set<Key>>(() => new Set(mode === "manual" ? ORDER : ORDER.filter((k) => !display(value, k))));
  const open = (k: Key) => setEditing((s) => new Set(s).add(k));
  const set = (patch: Partial<TwinData>) => onChange({ ...value, ...patch });

  return (
    <div className="card solid form">
      {ORDER.map((k) => {
        const isEditing = editing.has(k) || !!errors[k];
        const before = original ? display(original, k) : "";
        const changed = mode === "confirm" && before && before !== display(value, k);
        return (
          <div className="frow" key={k}>
            <span className="lbl">
              {LABELS[k]}
            </span>
            <div className="val">
              {isEditing ? (
                <Editor k={k} value={value} set={set} error={errors[k]} autoFocus={mode === "confirm" && editing.has(k) && !!display(value, k)} />
              ) : k === "genre" && value.genre ? (
                <span className="chips"><span className="chip">{value.genre}</span></span>
              ) : k === "artists" && value.artists.length ? (
                <span className="chips">{value.artists.map((a) => <span className="chip" key={a}>{a}</span>)}</span>
              ) : (
                <span className="val-text">{display(value, k)}</span>
              )}
              {changed && <span className="small">We read {before}.</span>}
              {mode === "confirm" && !isEditing && (
                <button type="button" className="pencil" aria-label={`Edit ${LABELS[k]}`} onClick={() => open(k)}>
                  <PencilIcon />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Editor({ k, value, set, error, autoFocus }: { k: Key; value: TwinData; set: (p: Partial<TwinData>) => void; error?: string; autoFocus?: boolean }) {
  const cls = (base: string, empty = false) => `${base}${error ? " err" : ""}${empty ? " empty" : ""}`;
  switch (k) {
    case "near":
      return (
        <div className="field">
          <input className={cls("input")} placeholder="City" value={value.city} autoFocus={autoFocus} onChange={(e) => set({ city: e.target.value })} aria-label="Twin's city" />
          <select className={cls("select", !value.country)} value={value.country} onChange={(e) => set({ country: e.target.value })} aria-label="Twin's country">
            <option value="">Country</option>
            {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      );
    case "age":
      return (
        <div className="field">
          <input className={cls("input")} inputMode="numeric" placeholder="e.g. 28" autoFocus={autoFocus} value={value.age ?? ""} aria-label="Twin's age"
            onChange={(e) => { const n = parseInt(e.target.value.replace(/\D/g, ""), 10); set({ age: Number.isFinite(n) ? n : null }); }} />
          {error && <span className="err-msg">{error}</span>}
        </div>
      );
    case "starSign":
      return (
        <div className="field">
          <select className={cls("select", !value.starSign)} value={value.starSign} onChange={(e) => set({ starSign: e.target.value })} aria-label="Twin's star sign">
            <option value="">Choose a sign</option>
            {STAR_SIGNS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      );
    case "listens": {
      const opts: string[] = [...LISTEN_TIMES];
      if (value.listens && !opts.includes(value.listens)) opts.unshift(value.listens);
      return (
        <div className="field">
          <select className={cls("select", !value.listens)} value={value.listens} onChange={(e) => set({ listens: e.target.value })} aria-label="When your twin usually listens">
            <option value="">Morning, afternoon…</option>
            {opts.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      );
    }
    case "joined":
      return (
        <div className="field">
          <select className={cls("select", !value.joinedMonth)} value={value.joinedMonth ?? ""} onChange={(e) => set({ joinedMonth: e.target.value ? Number(e.target.value) : null })} aria-label="Month your twin joined Spotify">
            <option value="">Month</option>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select className={cls("select", !value.joinedYear)} value={value.joinedYear ?? ""} onChange={(e) => set({ joinedYear: e.target.value ? Number(e.target.value) : null })} aria-label="Year your twin joined Spotify">
            <option value="">Year</option>
            {JOIN_YEARS.map((y) => <option key={y}>{y}</option>)}
          </select>
        </div>
      );
    case "genre":
      return (
        <div className="field">
          <input className={cls("input")} placeholder="e.g. Art Pop" value={value.genre} autoFocus={autoFocus} onChange={(e) => set({ genre: e.target.value })} aria-label="Shared top genre" />
          {error && <span className="err-msg">{error}</span>}
        </div>
      );
    case "artists":
      return <ArtistInput artists={value.artists} onChange={(artists) => set({ artists })} error={error} />;
  }
}

function ArtistInput({ artists, onChange, error }: { artists: string[]; onChange: (a: string[]) => void; error?: string }) {
  const [draft, setDraft] = useState("");
  const add = (text = draft) => {
    const name = text.trim().replace(/,$/, "").trim();
    if (name && !artists.includes(name) && artists.length < 10) onChange([...artists, name]);
    setDraft("");
  };
  return (
    <div className="field" style={{ flexWrap: "wrap" }}>
      {artists.length > 0 && (
        <span className="chips">
          {artists.map((a) => (
            <span className="chip" key={a}>
              {a}
              <button type="button" aria-label={`Remove ${a}`} onClick={() => onChange(artists.filter((x) => x !== a))}>×</button>
            </span>
          ))}
        </span>
      )}
      <input
        className={`input chip-input${error ? " err" : ""}`}
        placeholder={error ?? "Add artists"}
        value={draft}
        aria-label="Artists you have in common"
        onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
        onBlur={() => add()}
      />
    </div>
  );
}
