"use client";

import { useActionState, useEffect, useRef } from "react";
import { changePasswordAction, type ActionResult } from "@/app/actions";

const MIN_LENGTH = 12;

/** Current, new and confirmed password. When the change is required, success goes on to the collections. */
export function ChangePasswordForm({ username, required }: { username: string; required: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(changePasswordAction, {});

  useEffect(() => {
    if (state.saved) formRef.current?.reset();
  }, [state.saved]);

  return (
    <form ref={formRef} action={formAction} className="card flex flex-col gap-[22px] p-6 sm:p-8">
      {/* For password managers: which account the new password belongs to. */}
      <input type="text" name="username" value={username} autoComplete="username" readOnly hidden />
      <div>
        <label htmlFor="current-password" className="field-label">Current password</label>
        <input id="current-password" name="currentPassword" type="password" autoComplete="current-password" required className="field" />
      </div>
      <div>
        <label htmlFor="new-password" className="field-label">New password</label>
        <input id="new-password" name="newPassword" type="password" autoComplete="new-password" required
          minLength={MIN_LENGTH} className="field" aria-describedby="new-password-hint" />
        <p id="new-password-hint" className="field-hint">At least {MIN_LENGTH} characters. A few unrelated words work well.</p>
      </div>
      <div>
        <label htmlFor="confirm-password" className="field-label">Confirm new password</label>
        <input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" required
          minLength={MIN_LENGTH} className="field" />
      </div>

      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state.saved && !state.error && (
        <p role="status" className="text-sm text-muted">Password changed. Other browsers have been signed out.</p>
      )}

      <div className="flex justify-end">
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? "Saving…" : required ? "Change password and continue" : "Change password"}
        </button>
      </div>
    </form>
  );
}
