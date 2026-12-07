import type { Metadata } from "next";
import Link from "next/link";
import { LinkNotFound, Notice } from "@/components/Notice";
import { getStore } from "@/lib/db";
import { deleteMyData, unsubscribe } from "../../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Unsubscribe · Find Your Spotify Twin", robots: { index: false } };

export default async function Leave({
  params, searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ done?: string; confirm?: string }>;
}) {
  const { token } = await params;
  const { done, confirm } = await searchParams;

  if (done === "deleted") {
    return (
      <Notice emoji="👋" title="Your Data Is Gone." dim="Thanks for Trying Twin.">
        <p className="card-title">We deleted your profile, contact details and any match.</p>
        <Link href="/" className="btn full">Back to Home</Link>
      </Notice>
    );
  }

  const me = await getStore().personByToken(token);
  if (!me) return <LinkNotFound />;

  if (done === "unsubscribed") {
    return (
      <Notice emoji="🔕" title="You're Unsubscribed." dim="No More Emails.">
        <p className="card-title">You&apos;re still in the search. Check your status link anytime.</p>
        <Link href={`/s/${token}`} className="btn full">Back to My Status</Link>
      </Notice>
    );
  }

  if (confirm === "delete") {
    return (
      <Notice emoji="⚠️" title="Delete Everything?" dim="This Can't Be Undone.">
        <p className="card-title">We&apos;ll remove your profile, contact details and any match for good.</p>
        <form action={deleteMyData} className="stack">
          <input type="hidden" name="token" value={token} />
          <button className="btn full" type="submit">Yes, Delete My Data</button>
          <Link href={`/u/${token}`} className="btn ghost full">Keep My Data</Link>
        </form>
      </Notice>
    );
  }

  return (
    <Notice emoji="👋" title="Leaving Already?" dim="No Hard Feelings.">
      <p className="card-title">Choose what you want to stop.</p>
      <p className="small" style={{ lineHeight: 1.5 }}>
        Unsubscribing stops all emails, but you stay in the search and can still use your status link. Deleting removes your
        profile and contact for good, along with any match.
      </p>
      <form action={unsubscribe}>
        <input type="hidden" name="token" value={token} />
        <button className="btn full" type="submit" disabled={me.unsubscribed}>{me.unsubscribed ? "Already Unsubscribed" : "Unsubscribe From Emails"}</button>
      </form>
      <Link href={`/u/${token}?confirm=delete`} className="btn ghost full">Delete My Data</Link>
    </Notice>
  );
}
