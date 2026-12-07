"use client";
import { useState } from "react";
import { COUNTRIES, JOIN_YEARS, MONTHS, STAR_SIGNS } from "@/lib/constants";
import { isEmail } from "@/lib/normalize";
import type { SelfData } from "@/lib/types";
import { Steps, Title } from "./Steps";

type Errors = Partial<Record<keyof SelfData | "confirm" | "near" | "joined", string>>;

export const emptySelf = (): SelfData => ({
  name: "", starSign: "", city: "", country: "", age: null, joinedMonth: null, joinedYear: null,
  email: "", instagram: "", consent: false,
});

function validate(s: SelfData, confirm: string): Errors {
  const e: Errors = {};
  if (!s.consent) e.consent = "Tick this to continue. We only share your contact if you match.";
  if (!s.starSign) e.starSign = "Required";
  if (!s.city.trim() || !s.country) e.near = "Required";
  if (!s.age) e.age = "Required";
  else if (s.age < 13 || s.age > 110) e.age = "Check your age";
  if ((s.joinedMonth && !s.joinedYear) || (!s.joinedMonth && s.joinedYear)) e.joined = "Pick both";
  if (!s.email.trim()) e.email = "Required";
  else if (!isEmail(s.email)) e.email = "Check your email";
  if (!e.email && confirm.trim().toLowerCase() !== s.email.trim().toLowerCase()) e.confirm = "Emails don't match";
  return e;
}

export function AboutYou({
  value, onChange, onSubmit, submitting, serverError, confirm, onConfirm, onBack,
}: {
  value: SelfData;
  onChange: (s: SelfData) => void;
  onSubmit: () => void;
  submitting: boolean;
  serverError: string;
  confirm: string;
  onConfirm: (v: string) => void;
  onBack: () => void;
}) {
  const setConfirm = onConfirm;
  const [tried, setTried] = useState(false);
  const errors = tried ? validate(value, confirm) : {};
  const set = (p: Partial<SelfData>) => onChange({ ...value, ...p });
  const err = (k: keyof Errors) => (errors[k] ? " err" : "");

  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (Object.keys(validate(value, confirm)).length === 0) onSubmit();
      }}
    >
      <Steps step={3} back={onBack} />
      <Title main="Now, About You." dim="Your Twin Is Looking Too." />

      <div className={`card solid consent${errors.consent ? " danger" : ""}`}>
        <label className="check">
          <input type="checkbox" checked={value.consent} onChange={(e) => set({ consent: e.target.checked })} />
          <span>I agree to share my name, email and Instagram with my twin if we match.</span>
        </label>
        {errors.consent && <span className="inline-error">{errors.consent}</span>}
      </div>

      <div className="card solid form">
        <Row label="Name" optional>
          <input className="input" autoComplete="given-name" placeholder="e.g. Maya" value={value.name} onChange={(e) => set({ name: e.target.value })} />
        </Row>
        <Row label="Star sign" error={errors.starSign}>
          <select className={`select${err("starSign")}${value.starSign ? "" : " empty"}`} value={value.starSign} onChange={(e) => set({ starSign: e.target.value })}>
            <option value="">Choose your sign</option>
            {STAR_SIGNS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Row>
        <Row label="Where you live" error={errors.near}>
          <input className={`input${errors.near && !value.city.trim() ? " err" : ""}`} autoComplete="address-level2" placeholder="City" value={value.city} onChange={(e) => set({ city: e.target.value })} aria-label="Your city" />
          <select className={`select${errors.near && !value.country ? " err" : ""}${value.country ? "" : " empty"}`} value={value.country} onChange={(e) => set({ country: e.target.value })} aria-label="Your country">
            <option value="">Country</option>
            {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Row>
        <Row label="Age" error={errors.age}>
          <input className={`input${err("age")}`} inputMode="numeric" placeholder="e.g. 26" value={value.age ?? ""}
            onChange={(e) => { const n = parseInt(e.target.value.replace(/\D/g, ""), 10); set({ age: Number.isFinite(n) ? n : null }); }} />
        </Row>
        <Row label="Joined Spotify" optional error={errors.joined}>
          <select className={`select${err("joined")}${value.joinedMonth ? "" : " empty"}`} value={value.joinedMonth ?? ""} onChange={(e) => set({ joinedMonth: e.target.value ? Number(e.target.value) : null })} aria-label="Month you joined Spotify">
            <option value="">Month</option>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select className={`select${err("joined")}${value.joinedYear ? "" : " empty"}`} value={value.joinedYear ?? ""} onChange={(e) => set({ joinedYear: e.target.value ? Number(e.target.value) : null })} aria-label="Year you joined Spotify">
            <option value="">Year</option>
            {JOIN_YEARS.map((y) => <option key={y}>{y}</option>)}
          </select>
        </Row>
        <Row label="Email" error={errors.email}>
          <input className={`input${err("email")}`} type="email" autoComplete="email" placeholder="you@email.com" value={value.email} onChange={(e) => set({ email: e.target.value })} />
        </Row>
        <Row label="Confirm email" error={errors.confirm}>
          <input className={`input${err("confirm")}`} type="email" autoComplete="off" placeholder="Type it again" value={confirm} onChange={(e) => setConfirm(e.target.value)} onPaste={(e) => e.preventDefault()} />
        </Row>
        <Row label="Instagram" optional>
          <input className="input" autoCapitalize="none" placeholder="@yourhandle" value={value.instagram} onChange={(e) => set({ instagram: e.target.value })} />
        </Row>
      </div>

      {serverError && <p className="inline-error center" role="alert">{serverError}</p>}
      <button className="btn full" type="submit" disabled={submitting}>{submitting ? "Finding…" : "Find My Twin →"}</button>
      <p className="small center">We only use your email to tell you about your twin. You can delete your data anytime.</p>
    </form>
  );
}

function Row({ label, optional, error, children }: { label: string; optional?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div className="frow">
      <span className="lbl">{label}{optional && <span className="opt">(Optional)</span>}</span>
      <div className="field">
        {children}
        {error && <span className="err-msg">{error}</span>}
      </div>
    </div>
  );
}
