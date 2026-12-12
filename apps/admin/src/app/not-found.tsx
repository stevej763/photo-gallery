import Link from "next/link";
import { StatusCard } from "@/components/StatusCard";
import { ADMIN_TITLE } from "@/lib/site";

export default function NotFound() {
  return (
    <StatusCard
      title={`Not found / ${ADMIN_TITLE}`}
      heading="Nothing here"
      actions={<Link href="/collections" className="btn btn-primary">Back to collections</Link>}
    >
      <p>This page doesn&rsquo;t exist. If it was a collection, it may have been deleted.</p>
    </StatusCard>
  );
}
