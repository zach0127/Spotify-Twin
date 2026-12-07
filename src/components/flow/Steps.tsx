export function Steps({ step }: { step: 1 | 2 | 3 }) {
  return (
    <div className="steps" aria-label={`Step ${step} of 3`}>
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
