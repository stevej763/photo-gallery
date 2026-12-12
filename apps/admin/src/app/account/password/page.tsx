import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader } from "@/components/AdminHeader";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { ArrowLeft } from "@/components/icons";
import { requiredSetting } from "@/lib/env";
import { requireSignedIn, sessionState } from "@/lib/session";
import { ADMIN_TITLE } from "@/lib/site";

export const metadata: Metadata = { title: `Change password / ${ADMIN_TITLE}` };

/** Changing the admin's password. Required (nothing else opens) while it is still ADMIN_PASSWORD. */
export default async function ChangePasswordPage() {
  await requireSignedIn();
  const required = (await sessionState()) === "must-change-password";

  return (
    <>
      <AdminHeader />
      <main className="mx-auto max-w-[560px] px-4 pt-6 pb-20 sm:px-8">
        {required ? (
          <div className="min-h-11" />
        ) : (
          <Link href="/collections" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-accent">
            <ArrowLeft /> Collections
          </Link>
        )}
        <h1 className="mt-2 text-[32px] font-semibold tracking-[-0.01em]">Change password</h1>
        <p className="mt-1.5 mb-7 text-muted">
          {required
            ? "You signed in with the first password, the one set in ADMIN_PASSWORD. Choose your own before you go on."
            : "Every other browser signed in to the admin will be signed out."}
        </p>
        <ChangePasswordForm username={requiredSetting("ADMIN_USERNAME")} required={required} />
      </main>
    </>
  );
}
