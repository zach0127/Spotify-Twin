import Link from "next/link";

export default function Landing() {
  return (
    <main className="page mid">
      <div className="col wide" style={{ gap: 24 }}>
        <div className="overline">Find your Spotify twin</div>
        <h1 className="h1 xl">
          Your Spotify Twin Is Out There.
          <span className="dim">Let&apos;s Go Find Them.</span>
        </h1>
        <p className="body">
          Upload your two twin slides from Wrapped. We compare them with everyone else&apos;s and (fingers crossed 🤞)
          help you find your music twin out there!
        </p>
        <Link href="/start" className="btn fit">Find My Spotify Twin →</Link>
        <p className="small">Free · Takes 20 seconds · No account</p>
      </div>
    </main>
  );
}
