import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { StatusPage, textAction } from "@/components/StatusPage";
import { SITE_NAME } from "@/lib/site";

export default function NotFound() {
  return (
    <StatusPage
      title={`Page not found / ${SITE_NAME}`}
      eyebrow="404 · Not found"
      heading="There&rsquo;s nothing at this address."
      actions={<Link href="/" className={textAction}>See the collections <ArrowRight size={18} /></Link>}
    >
      <p>The link may be mistyped, or the page may have moved.</p>
    </StatusPage>
  );
}
