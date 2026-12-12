"use client";

import Link from "next/link";
import { useEffect } from "react";
import { primaryAction, StatusPage, textAction } from "@/components/StatusPage";
import { SITE_NAME } from "@/lib/site";

/** Shown when a page fails to render, usually because the API is unreachable. */
export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <StatusPage
      title={`Something went wrong / ${SITE_NAME}`}
      eyebrow="Something went wrong"
      heading="This page didn&rsquo;t load."
      actions={
        <>
          <button type="button" onClick={retry} className={primaryAction}>Try again</button>
          <Link href="/" className={textAction}>Go to the homepage</Link>
        </>
      }
    >
      <p>The gallery may be briefly unavailable. Try again in a moment.</p>
    </StatusPage>
  );
}
