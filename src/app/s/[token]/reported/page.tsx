import Link from "next/link";
import { Notice } from "@/components/Notice";

export default async function Reported({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <Notice emoji="🙏" title="Thanks for Telling Us." dim="We've Hidden This Match.">
      <p className="card-title">Your contact is now hidden from this person, and theirs from you.</p>
      <p className="small">We&apos;ll keep looking and email you if we find someone who fits better.</p>
      <Link href={`/s/${token}`} className="btn full">Back to My Status</Link>
    </Notice>
  );
}
