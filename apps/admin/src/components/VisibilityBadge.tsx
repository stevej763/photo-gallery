import type { Visibility } from "@/lib/api";
import { Globe, LinkIcon, Lock, Star } from "./icons";

const pill = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-medium";

/** Who can see a collection. Each has an icon as well as a colour, so colour isn't the only cue. */
export function VisibilityBadge({ visibility }: { visibility: Visibility }) {
  if (visibility === "PUBLIC") {
    return <span className={`${pill} bg-badge-public text-badge-public-ink`}><Globe size={14} strokeWidth={2} /> Public</span>;
  }
  if (visibility === "UNLISTED") {
    return <span className={`${pill} bg-badge-unlisted text-badge-unlisted-ink`}><LinkIcon size={14} strokeWidth={2} /> Unlisted</span>;
  }
  return <span className={`${pill} bg-badge-private text-badge-private-ink`}><Lock size={14} strokeWidth={2} /> Private · PIN</span>;
}

export function HomepageBadge() {
  return <span className={`${pill} bg-badge-neutral text-badge-neutral-ink`}><Star size={14} strokeWidth={2} /> On homepage</span>;
}
