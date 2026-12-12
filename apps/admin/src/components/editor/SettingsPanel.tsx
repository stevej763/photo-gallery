"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { deleteCollectionAction, updateCollectionAction, type ActionResult } from "@/app/actions";
import type { Collection, Visibility } from "@/lib/api";
import { ConfirmDialog } from "../ConfirmDialog";
import { Trash } from "../icons";
import { VisibilityFields } from "../VisibilityFields";

/** The collection's settings: title, description, who can see it, PIN, downloads, homepage, delete. */
export function SettingsPanel({ collection }: { collection: Collection }) {
  const [visibility, setVisibility] = useState<Visibility>(collection.visibility);
  const [changingPin, setChangingPin] = useState(false);
  const pinRef = useRef<HTMLInputElement>(null);
  const [state, dispatch, pending] = useActionState<ActionResult, FormData>(updateCollectionAction.bind(null, collection.id), {});
  const [, startTransition] = useTransition();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  /** Edited since the last save: hides "Changes saved." until the next one. */
  const [editedSinceSave, setEditedSinceSave] = useState(false);

  // After a save, a new PIN is stored: go back to showing it masked.
  const [lastSaved, setLastSaved] = useState(state.saved);
  if (state.saved !== lastSaved) {
    setLastSaved(state.saved);
    setChangingPin(false);
    setEditedSinceSave(false);
  }
  const showSaved = Boolean(state.saved) && !editedSinceSave && !pending;

  useEffect(() => {
    if (changingPin) pinRef.current?.focus();
  }, [changingPin]);

  const hasPin = collection.passwordProtected;
  const enteringPin = visibility === "PRIVATE" && (!hasPin || changingPin);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    // Dispatch by hand rather than through <form action>, which resets the fields afterwards, even on an error.
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  function confirmDelete() {
    setDeleteError(null);
    startDelete(async () => {
      const result = await deleteCollectionAction(collection.id);
      if (result?.error) setDeleteError(result.error);
    });
  }

  return (
    <form onSubmit={onSubmit} onChange={() => setEditedSinceSave(true)} className="card flex flex-col gap-5 p-6" aria-labelledby="settings-title">
      <h2 id="settings-title" className="text-lg font-semibold">Settings</h2>

      <div>
        <label htmlFor="settings-title-field" className="field-label">Title</label>
        <input id="settings-title-field" name="title" defaultValue={collection.title} required maxLength={255} className="field" />
      </div>

      <div>
        <label htmlFor="settings-description" className="field-label">
          Description <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id="settings-description" name="description" rows={3} defaultValue={collection.description ?? ""} maxLength={10000} className="field resize-y" />
      </div>

      <VisibilityFields value={visibility} onChange={setVisibility} />

      {visibility === "PRIVATE" && (
        <div>
          <label htmlFor="settings-pin" className="field-label">PIN</label>
          <div className="flex gap-2">
            {enteringPin ? (
              <input
                key="new-pin"
                ref={pinRef}
                id="settings-pin"
                name="accessPin"
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                required={!hasPin}
                minLength={4}
                maxLength={128}
                placeholder={hasPin ? "New PIN" : undefined}
                aria-describedby="settings-pin-hint"
                className="field"
              />
            ) : (
              // The PIN is stored hashed, so there is nothing to show: a fixed mask says one is set.
              <input key="masked-pin" id="settings-pin" type="password" value="••••" readOnly disabled aria-describedby="settings-pin-hint" className="field" />
            )}
            {hasPin && (
              <button type="button" onClick={() => setChangingPin((changing) => !changing)} className="btn btn-secondary flex-none">
                {changingPin ? "Keep current" : "Change"}
              </button>
            )}
          </div>
          <p id="settings-pin-hint" className="field-hint">
            {enteringPin ? "At least 4 digits. " : ""}Send the PIN separately from the link.
          </p>
        </div>
      )}

      <label className="flex items-start gap-3">
        <input type="checkbox" name="allowDownloads" defaultChecked={collection.allowDownloads} className="mt-0.5 size-5 flex-none accent-accent" />
        <span>
          <span className="block text-[15px] font-medium">Allow downloads</span>
          <span className="mt-0.5 block text-[13px] text-muted">Visitors can save full-size copies</span>
        </span>
      </label>

      {visibility === "PUBLIC" && (
        <label className="flex items-start gap-3">
          {collection.homepage && <input type="hidden" name="homepage" value="on" />}
          <input
            type="checkbox"
            name={collection.homepage ? undefined : "homepage"}
            defaultChecked={collection.homepage}
            disabled={collection.homepage}
            className="mt-0.5 size-5 flex-none accent-accent"
          />
          <span>
            <span className="block text-[15px] font-medium">Use as homepage collection</span>
            <span className="mt-0.5 block text-[13px] text-muted">
              {collection.homepage
                ? "This is the homepage collection. To change it, make another public collection the homepage."
                : "Featured at the top of your site. Replaces the current one."}
            </span>
          </span>
        </label>
      )}

      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}

      <div className="flex flex-col gap-2">
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? "Saving…" : "Save changes"}
        </button>
        <p aria-live="polite" className="min-h-5 text-center text-sm text-muted">{showSaved ? "Changes saved." : ""}</p>
      </div>

      <div className="border-t border-line pt-4">
        <button
          type="button"
          onClick={() => setConfirmingDelete(true)}
          disabled={collection.homepage}
          aria-describedby={collection.homepage ? "delete-homepage-hint" : undefined}
          className="btn btn-danger-text"
        >
          <Trash /> Delete collection
        </button>
        {collection.homepage && (
          <p id="delete-homepage-hint" className="field-hint">The homepage collection can&rsquo;t be deleted.</p>
        )}
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        title={`Delete “${collection.title}”?`}
        busy={deleting}
        error={deleteError}
        confirmLabel="Delete collection"
        onConfirm={confirmDelete}
        onCancel={() => {
          setConfirmingDelete(false);
          setDeleteError(null);
        }}
      >
        <p>
          {collection.photoCount === 0
            ? "The collection will be deleted."
            : `The collection and its ${collection.photoCount} ${collection.photoCount === 1 ? "photo" : "photos"} will be deleted.`}
          {collection.visibility !== "PUBLIC" && " Its share link will stop working."}
        </p>
      </ConfirmDialog>
    </form>
  );
}
