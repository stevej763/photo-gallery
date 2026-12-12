import Link from "next/link";
import { SITE_NAME } from "@/lib/site";
import { Menu } from "./icons";
import { ThemeToggle } from "./ThemeToggle";

/**
 * isolated: for private and unlisted collections, which are a separate part of the site. They show the
 * name only, with no links into the public portfolio.
 */
export function SiteHeader({ isolated = false }: { isolated?: boolean }) {
  const wordmark = "display text-[19px] sm:text-[22px]";
  return (
    <header className="border-b border-line">
      <div className="page flex min-h-[60px] items-center justify-between gap-4 py-2 pr-2 sm:min-h-0 sm:py-4 sm:pr-(--page-pad)">
        {isolated ? (
          <span className={wordmark}>{SITE_NAME}</span>
        ) : (
          <Link href="/" className={`${wordmark} hover:text-accent`}>{SITE_NAME}</Link>
        )}
        <div className="flex items-center gap-2 sm:-mr-3 sm:gap-5">
          {!isolated && (
            <>
              <nav aria-label="Main" className="hidden gap-8 text-body sm:flex">
                <NavLinks />
              </nav>
              {/* Phones: the same links behind a menu button. <details> works without JavaScript. */}
              <details className="group relative sm:hidden">
                <summary aria-label="Menu" className="flex size-(--touch-min) cursor-pointer list-none items-center justify-center rounded-control [&::-webkit-details-marker]:hidden">
                  <Menu size={22} />
                </summary>
                <nav aria-label="Main" className="absolute right-0 z-10 mt-1 flex min-w-44 flex-col rounded-control border border-line bg-bg py-1 shadow-lg">
                  <NavLinks />
                </nav>
              </details>
            </>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

function NavLinks() {
  const link = "flex min-h-(--touch-min) items-center px-4 hover:text-accent sm:min-h-0 sm:px-0";
  return (
    <>
      <Link href="/#collections" className={link}>Collections</Link>
      <Link href="/about" className={link}>About</Link>
    </>
  );
}
