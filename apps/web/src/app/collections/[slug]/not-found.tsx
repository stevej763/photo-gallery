import { StatusPage } from "@/components/StatusPage";
import { SITE_NAME } from "@/lib/site";

/** Isolated: the visitor may have followed a private or unlisted link, so no links into the portfolio. */
export default function CollectionNotFound() {
  return (
    <StatusPage title={`Collection not found / ${SITE_NAME}`} eyebrow="404 · Not found" heading="This collection isn&rsquo;t here." isolated>
      <p>The link may be mistyped, or the collection may have been removed. Check the link you were sent.</p>
    </StatusPage>
  );
}
