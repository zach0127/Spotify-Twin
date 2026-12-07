import Link from "next/link";

/** `back` is a page to link to, or a function that returns to the previous step. */
export function Steps({ step, back }: { step: 1 | 2 | 3; back?: string | (() => void) }) {
  return (
    <div className="steps" aria-label={`Step ${step} of 3`}>
      {back && (typeof back === "string"
        ? <Link href={back} className="back">← Back</Link>
        : <button type="button" className="back" onClick={back}>← Back</button>)}
      <span className="step-pill">Step 0{step}</span>
      <div className="bars">
        {[1, 2, 3].map((i) => (
          <span key={i} className={i <= step ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}

export function Title({ main, dim }: { main: string; dim?: string }) {
  return (
    <h1 className="h1">
      {main}
      {dim && <span className="dim">{dim}</span>}
    </h1>
  );
}
