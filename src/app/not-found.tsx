import Link from "next/link";
import { Notice } from "@/components/Notice";

export default function NotFound() {
  return (
    <Notice emoji="🎧" title="Page Not Found." dim="Let's Get You Back.">
      <Link href="/" className="btn full">Back to Home</Link>
    </Notice>
  );
}
