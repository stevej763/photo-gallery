"use client";

import { useEffect } from "react";
import { primaryAction, StatusPage } from "@/components/StatusPage";
import { SITE_NAME } from "@/lib/site";

/** Isolated, like the collection's own page: no links into the portfolio. */
export default function CollectionError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <StatusPage
      title={`Something went wrong / ${SITE_NAME}`}
      eyebrow="Something went wrong"
      heading="This collection didn&rsquo;t load."
      actions={<button type="button" onClick={retry} className={primaryAction}>Try again</button>}
      isolated
    >
      <p>The gallery may be briefly unavailable. Try again in a moment.</p>
    </StatusPage>
  );
}
