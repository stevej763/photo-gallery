import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { sessionState } from "@/lib/session";
import { loginAction } from "../actions";
import { ADMIN_TITLE, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: `Sign in / ${ADMIN_TITLE}` };

const ERRORS: Record<string, string> = {
  "rate-limited": "Too many failed attempts. Try again in 15 minutes.",
  invalid: "The username or password was not accepted.",
  unavailable: "Signing in is not possible right now. Try again in a minute.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  // When the API is down there is no session to check: show the form (signing in will explain).
  const state = await sessionState().catch(() => "signed-out");
  if (state !== "signed-out") redirect("/collections");
  const { error } = await searchParams;
  const message = error ? (ERRORS[error] ?? ERRORS.invalid) : null;

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <form action={loginAction} className="card flex w-full max-w-[400px] flex-col gap-5 p-8">
        <div className="flex items-center gap-2.5">
          <span className="font-display text-xl tracking-[-0.01em]">{SITE_NAME}</span>
          <span className="rounded-md bg-badge-neutral px-2 py-[3px] text-xs font-medium text-badge-neutral-ink">Admin</span>
        </div>
        <h1 className="text-2xl font-semibold">Sign in</h1>
        <div>
          <label htmlFor="username" className="field-label">Username</label>
          <input id="username" name="username" autoComplete="username" required className="field" />
        </div>
        <div>
          <label htmlFor="password" className="field-label">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
        </div>
        {message && <p role="alert" className="text-sm text-danger">{message}</p>}
        <button type="submit" className="btn btn-primary">Sign in</button>
      </form>
    </main>
  );
}
