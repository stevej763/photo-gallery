"use client";

import { useActionState, useRef, useState } from "react";
import { createCollectionAction, type ActionResult } from "@/app/actions";
import type { Visibility } from "@/lib/api";
import { Close } from "./icons";
import { VisibilityFields } from "./VisibilityFields";

/** "+ New collection" and its dialog. Creating opens the new collection's editor. */
export function NewCollectionDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [visibility, setVisibility] = useState<Visibility>("PRIVATE");
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(createCollectionAction, {});

  function open() {
    formRef.current?.reset();
    setVisibility("PRIVATE");
    dialogRef.current?.showModal();
  }

  return (
    <>
      <button type="button" onClick={open} className="btn btn-primary">+ New collection</button>
      <dialog
        ref={dialogRef}
        aria-labelledby="new-collection-title"
        className="m-auto w-[min(100%-2rem,520px)] rounded-card bg-card text-ink shadow-xl"
      >
        <form ref={formRef} action={formAction} className="flex flex-col gap-[22px] px-6 pt-7 pb-8 sm:px-8">
          <div className="flex items-center justify-between">
            <h2 id="new-collection-title" className="text-[22px] font-semibold">New collection</h2>
            <button type="button" onClick={() => dialogRef.current?.close()} aria-label="Close" className="btn btn-ghost btn-icon">
              <Close size={20} />
            </button>
          </div>

          <div>
            <label htmlFor="new-title" className="field-label">Title</label>
            <input id="new-title" name="title" required maxLength={255} autoFocus className="field" aria-describedby="new-title-hint" />
            <p id="new-title-hint" className="field-hint">The web address is made from the title.</p>
          </div>

          <VisibilityFields value={visibility} onChange={setVisibility} privateHint="Link plus a PIN: for clients, family and friends" />

          {visibility === "PRIVATE" && (
            <div>
              <label htmlFor="new-pin" className="field-label">PIN</label>
              <input id="new-pin" name="accessPin" type="password" inputMode="numeric" autoComplete="new-password"
                required minLength={4} maxLength={128} className="field" aria-describedby="new-pin-hint" />
              <p id="new-pin-hint" className="field-hint">At least 4 digits. You can change it later.</p>
            </div>
          )}

          {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => dialogRef.current?.close()} className="btn btn-secondary">Cancel</button>
            <button type="submit" disabled={pending} className="btn btn-primary">
              {pending ? "Creating…" : "Create and add photos"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
