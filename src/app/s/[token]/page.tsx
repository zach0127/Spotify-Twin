import type { Metadata } from "next";
import { CopyButton } from "@/components/CopyButton";
import { LinkNotFound, Notice } from "@/components/Notice";
import { ShareBox } from "@/components/ShareBox";
import { withPhotos } from "@/lib/artists";
import { getStore } from "@/lib/db";
import { activeMatch, otherId } from "@/lib/match";
import { siteUrl } from "@/lib/site";
import { reportMatch } from "../../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your Status · Find Your Spotify Twin", robots: { index: false } };

export default async function StatusPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const store = getStore();
  const me = await store.personByToken(token);
  if (!me) return <LinkNotFound />;

  const match = activeMatch(await store.matchesFor(me.id));
  const twin = match ? await store.personById(otherId(match, me.id)) : null;

  if (!match || !twin) {
    return (
      <Notice emoji="🫶" title={me.name ? `Welcome Back, ${me.name}.` : "Welcome Back."} dim="Still Looking for Your Twin.">
        <p className="card-title">No twin yet. We&apos;ll email you the moment we find one.</p>
        <p className="small" style={{ lineHeight: 1.5 }}>Meanwhile, share the link so more listeners join. The more people upload, the sooner you match.</p>
        <ShareBox url={siteUrl()} />
      </Notice>
    );
  }

  const artists = await withPhotos(me.twin_artists);
  const emailOnly = !twin.name && !twin.instagram;
  const igHandle = twin.instagram?.replace(/^@/, "");

  return (
    <main className="page mid">
      <div className="col">
        <div className="emoji" aria-hidden>🎉</div>
        <h1 className="h1">
          We Found Your Twin!
          <span className="dim">{twin.name ? `Say Hi to ${twin.name}.` : "Say Hi Over Email."}</span>
        </h1>

        <div className="card solid" style={{ paddingTop: 4, paddingBottom: 4 }}>
          {!emailOnly && twin.name && (
            <div className="kv"><span className="k">Name</span><span className="v">{twin.name}</span></div>
          )}
          <div className="kv">
            <span className="k">Email</span>
            <span className="v">
              <a href={`mailto:${twin.email}`} style={{ textDecoration: "none" }}>{twin.email}</a>
              <CopyButton value={twin.email} label="Email" />
            </span>
          </div>
          {igHandle && (
            <div className="kv">
              <span className="k">Instagram</span>
              <span className="v">
                <a href={`https://instagram.com/${encodeURIComponent(igHandle)}`} target="_blank" rel="noreferrer" className="link" style={{ fontSize: 15 }}>@{igHandle}</a>
                <CopyButton value={`@${igHandle}`} label="Instagram" />
              </span>
            </div>
          )}
        </div>

        {(artists.length > 0 || me.twin_genre) && (
          <div className="card solid">
            {artists.length > 0 && (
              <>
                <div className="small" style={{ fontSize: 14 }}>Artists you both love</div>
                <div className="artists">
                  {artists.map((a) => (
                    <div className="artist" key={a.name}>
                      {a.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="ph" src={a.photo} alt="" />
                      ) : (
                        <span className="ph">{a.name.charAt(0)}</span>
                      )}
                      {a.name}
                    </div>
                  ))}
                </div>
              </>
            )}
            {artists.length > 0 && me.twin_genre && <div className="divider" />}
            {me.twin_genre && (
              <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
                <span className="small" style={{ fontSize: 14 }}>Shared genre</span>
                <span className="chip">{me.twin_genre}</span>
              </div>
            )}
          </div>
        )}

        <form action={reportMatch} id="report" className="center">
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="link" style={{ fontSize: 14 }}>Wrong Match? Report It</button>
        </form>
      </div>
    </main>
  );
}
