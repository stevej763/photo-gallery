import { SITE_NAME } from "@/lib/site";

/** A centred card explaining why there is nothing to show (not found, an error), like the sign-in page. */
export function StatusCard({ title, heading, children, actions }: {
  /** The browser tab's title. */
  title: string;
  heading: string;
  children: React.ReactNode;
  actions: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <title>{title}</title>
      <div className="card flex w-full max-w-[440px] flex-col gap-4 p-8">
        <div className="flex items-center gap-2.5">
          <span className="font-display text-xl tracking-[-0.01em]">{SITE_NAME}</span>
          <span className="rounded-md bg-badge-neutral px-2 py-[3px] text-xs font-medium text-badge-neutral-ink">Admin</span>
        </div>
        <h1 className="text-2xl font-semibold">{heading}</h1>
        <div className="text-[15px] leading-relaxed text-muted">{children}</div>
        <div className="mt-2 flex flex-wrap gap-2">{actions}</div>
      </div>
    </main>
  );
}
