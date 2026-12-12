import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/**
 * A page that explains why there is no content (not found, an error). isolated: under a collection's address,
 * where the visitor may have come from a private or unlisted link, so the page shows no links into the portfolio.
 */
export function StatusPage({
  title,
  eyebrow,
  heading,
  children,
  actions,
  isolated = false,
}: {
  /** The browser tab's title. */
  title: string;
  eyebrow: string;
  heading: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  isolated?: boolean;
}) {
  return (
    <>
      <title>{title}</title>
      <meta name="robots" content="noindex" />
      <SiteHeader isolated={isolated} />
      <main className="page pt-16 pb-24 sm:pt-[120px] sm:pb-[140px]">
        <p className="eyebrow mb-3">{eyebrow}</p>
        <h1 className="display text-[34px] leading-[1.1] sm:text-hero sm:leading-[1.05]">{heading}</h1>
        <div className="mt-4 max-w-[600px] text-body leading-[1.6] text-muted sm:text-lede">{children}</div>
        {actions && <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">{actions}</div>}
      </main>
      {!isolated && <SiteFooter />}
    </>
  );
}

export const primaryAction =
  "inline-flex h-[52px] items-center rounded-control bg-accent px-6 text-base font-medium text-on-accent transition-opacity hover:opacity-90";
export const textAction = "inline-flex min-h-(--touch-min) items-center gap-2 text-body text-accent hover:underline";
