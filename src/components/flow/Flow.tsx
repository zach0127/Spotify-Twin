"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { emptyTwin, type SelfData, type TwinData } from "@/lib/types";
import { ShareBox } from "../ShareBox";
import { AboutYou, emptySelf } from "./AboutYou";
import { Steps, Title } from "./Steps";
import { TwinForm, validateTwin, type TwinErrors } from "./TwinForm";
import { Upload } from "./Upload";

type Stage = "upload" | "manual" | "confirm" | "about" | "done";
const KEY = "twin-flow-v1";

export function Flow({ shareUrl }: { shareUrl: string }) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("upload");
  const [twin, setTwin] = useState<TwinData>(emptyTwin);
  const [original, setOriginal] = useState<TwinData | undefined>();
  const [self, setSelf] = useState<SelfData>(emptySelf);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [twinErrors, setTwinErrors] = useState<TwinErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [ready, setReady] = useState(false);
  const [statusLink, setStatusLink] = useState("");

  // Keep progress if the page is refreshed (screenshots themselves are never stored).
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (saved?.stage && saved.stage !== "upload") {
        /* eslint-disable react-hooks/set-state-in-effect -- restoring saved progress after mount */
        setStage(saved.stage === "done" ? "upload" : saved.stage);
        setTwin(saved.twin);
        setOriginal(saved.original);
        setSelf({ ...saved.self, consent: false });
        /* eslint-enable react-hooks/set-state-in-effect */
      }
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    sessionStorage.setItem(KEY, JSON.stringify({ stage, twin, original, self: { ...self, email: "", consent: false } }));
  }, [ready, stage, twin, original, self]);

  const go = (s: Stage) => {
    setStage(s);
    window.scrollTo({ top: 0 });
  };

  const checkTwin = (to: Stage, mode: "confirm" | "manual" = "confirm") => {
    const e = validateTwin(twin, mode);
    setTwinErrors(e);
    if (Object.keys(e).length === 0) go(to);
  };

  async function submit() {
    setSubmitting(true);
    setServerError("");
    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ twin, self }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Something went wrong. Please try again.");
      sessionStorage.removeItem(KEY);
      if (body.status === "matched" && body.token) router.push(`/s/${body.token}`);
      else {
        setStatusLink(body.token ? `${window.location.origin}/s/${body.token}` : "");
        go("done");
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!ready) return null;

  return (
    <div className={stage === "done" ? "col done" : "col"}>
      {/* Kept mounted (just hidden) so Back from Confirm still shows the added screenshots. */}
      <div style={{ display: stage === "upload" ? "contents" : "none" }}>
        <Upload
          onManual={() => go("manual")}
          onDone={(t) => { setTwin(t); setOriginal(t); setTwinErrors({}); go("confirm"); }}
        />
      </div>

      {stage === "manual" && (
        <>
          <Steps step={1} back={() => go("upload")} />
          <Title main="Enter It Yourself." dim="Copy It From Your Wrapped." />
          <div className="overline">All fields required</div>
          <TwinForm key="manual" mode="manual" value={twin} onChange={setTwin} errors={twinErrors} />
          <button className="btn full" onClick={() => { setOriginal(undefined); checkTwin("about", "manual"); }}>Next →</button>
          <p className="link-row">Have the screenshots after all? <button className="link" onClick={() => go("upload")}>Upload Them Instead</button></p>
        </>
      )}

      {stage === "confirm" && (
        <>
          <Steps step={2} back={() => go("upload")} />
          <Title main="Here's What We Read." dim="Double Check Everything." />
          <TwinForm key="confirm" mode="confirm" value={twin} original={original} onChange={setTwin} errors={twinErrors} />
          <button className="btn full" onClick={() => checkTwin("about")}>Looks Right →</button>
          <p className="link-row"><button className="link" onClick={() => go("upload")}>Upload Different Screenshots</button></p>
        </>
      )}

      {stage === "about" && (
        <AboutYou
          value={self}
          onChange={setSelf}
          confirm={confirmEmail}
          onConfirm={setConfirmEmail}
          onBack={() => go(original ? "confirm" : "manual")} onSubmit={submit} submitting={submitting} serverError={serverError} />
      )}

      {stage === "done" && (
        <>
          <div className="emoji" aria-hidden>🫶</div>
          <Title main="Thanks, You're In." dim="We'll Email You on a Match." />
          <div className="card solid link-card">
            <section className="link-block">
              <div className="link-label">🔒 Your status link · just for you</div>
              {statusLink ? (
                <>
                  <ShareBox url={statusLink} copyOnly compact />
                  <p className="link-help">We&apos;ll email you as soon as we find a match. Save this link to check your status anytime. We emailed it too, so check spam if it&apos;s not in your inbox.</p>
                </>
              ) : (
                <p className="link-help">You&apos;d already signed up with this email, so we sent your status link there again. We&apos;ll email you as soon as we find a match. Check spam if it&apos;s not in your inbox.</p>
              )}
            </section>
            <section className="link-block">
              <div className="link-label">👯 Invite friends</div>
              <ShareBox url={shareUrl} compact />
              <p className="link-help">The more people join, the sooner you match.</p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
