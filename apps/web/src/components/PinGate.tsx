import { verifyCollectionPin } from "@/app/collections/[slug]/actions";
import { Lock } from "./icons";

const ERRORS: Record<string, string> = {
  "rate-limited": "Too many attempts. Try again in 15 minutes.",
  "invalid-pin": "The PIN was not accepted.",
  unavailable: "The gallery is unavailable right now. Try again in a moment.",
};

/** The PIN form for a private collection. error comes from ?error= after a failed attempt (see actions.ts). */
export function PinGate({ slug, title, error }: { slug: string; title: string; error?: string }) {
  const message = error ? (ERRORS[error] ?? ERRORS["invalid-pin"]) : null;
  return (
    <main className="px-6 pt-20 pb-24 sm:pt-[120px] sm:pb-[140px]">
      <form action={verifyCollectionPin.bind(null, slug)} className="mx-auto flex max-w-[420px] flex-col items-center text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-soft text-accent">
          <Lock size={24} />
        </div>
        <p className="eyebrow mt-6 mb-3">Private collection</p>
        <h1 className="display text-[34px] leading-[1.1] sm:text-[44px]">{title}</h1>
        <p className="mt-4 mb-8 text-base leading-[1.6] text-muted">
          This gallery is private. Enter the PIN you were given to see the photos.
        </p>
        <label htmlFor="pin" className="mb-2 self-stretch text-left text-small text-muted">PIN</label>
        <input
          id="pin"
          name="pin"
          type="password"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? "pin-error" : undefined}
          className="h-14 self-stretch rounded-control border border-field-border bg-field text-center text-2xl tracking-[.3em] text-ink"
        />
        {message && (
          <p id="pin-error" role="alert" className="mt-3 self-stretch text-left text-small text-error">{message}</p>
        )}
        <button
          type="submit"
          className="mt-4 h-[52px] self-stretch rounded-control bg-accent text-base font-medium text-on-accent transition-opacity hover:opacity-90"
        >
          View photos
        </button>
        <p className="mt-4 text-[13px] text-muted">You&rsquo;ll stay signed in to this gallery for 12 hours on this device.</p>
      </form>
    </main>
  );
}
