import Link from "next/link";

/** The simple emoji + two-line title + card layout used by the status, report and unsubscribe screens. */
export function Notice({ emoji, title, dim, children }: { emoji: string; title: string; dim: string; children?: React.ReactNode }) {
  return (
    <main className="page mid">
      <div className="col">
        <div className="emoji" aria-hidden>{emoji}</div>
        <h1 className="h1">
          {title}
          <span className="dim">{dim}</span>
        </h1>
        {children && <div className="card solid stack">{children}</div>}
      </div>
    </main>
  );
}

export function LinkNotFound() {
  return (
    <Notice emoji="🤔" title="Link Not Found." dim="It May Have Been Deleted.">
      <p className="card-title">This status link doesn&apos;t match anyone in our list.</p>
      <p className="small">If you deleted your data, you can always sign up again.</p>
      <Link href="/" className="btn full">Find My Spotify Twin</Link>
    </Notice>
  );
}
