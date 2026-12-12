import Link from "next/link";
import { logoutAction } from "@/app/actions";
import { publicSiteUrl } from "@/lib/links";
import { External } from "./icons";
import { SITE_NAME } from "@/lib/site";

export function AdminHeader() {
  return (
    <header className="border-b border-line bg-card">
      <div className="mx-auto flex min-h-16 max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 sm:px-8">
        <Link href="/collections" className="flex items-center gap-2.5">
          <span className="font-display text-xl tracking-[-0.01em]">{SITE_NAME}</span>
          <span className="rounded-md bg-badge-neutral px-2 py-[3px] text-xs font-medium text-badge-neutral-ink">Admin</span>
        </Link>
        <nav aria-label="Account" className="flex items-center gap-1">
          <a href={publicSiteUrl()} target="_blank" rel="noopener" className="btn btn-ghost">
            View site <External />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          <Link href="/account/password" className="btn btn-ghost text-muted">Password</Link>
          <form action={logoutAction}>
            <button type="submit" className="btn btn-ghost text-muted">Sign out</button>
          </form>
        </nav>
      </div>
    </header>
  );
}
