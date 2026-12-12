"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StatusCard } from "@/components/StatusCard";
import { ADMIN_TITLE } from "@/lib/site";

/** Shown when a page fails to render, usually because the API is unreachable. */
export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <StatusCard
      title={`Something went wrong / ${ADMIN_TITLE}`}
      heading="This page didn&rsquo;t load"
      actions={
        <>
          <button type="button" onClick={retry} className="btn btn-primary">Try again</button>
          <Link href="/collections" className="btn btn-secondary">Back to collections</Link>
        </>
      }
    >
      <p>The API or photo storage may be unavailable. Check that the containers are running, then try again.</p>
    </StatusCard>
  );
}
