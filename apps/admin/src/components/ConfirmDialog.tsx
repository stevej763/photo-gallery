"use client";

import { useEffect, useId, useRef } from "react";

/**
 * A small modal asking to confirm a delete. Uses <dialog>, so focus stays inside, Esc cancels, and focus
 * returns to the button that opened it.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = "Delete",
  busy = false,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  confirmLabel?: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // A page can hold several of these (the editor has two): each needs its own heading id.
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      className="m-auto w-[min(100%-2rem,440px)] rounded-card bg-card p-6 text-ink shadow-xl"
    >
      <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 text-[15px] leading-relaxed text-muted">
        {children}
        <p className="mt-2">This can&rsquo;t be undone.</p>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="btn btn-secondary" autoFocus>Cancel</button>
        <button type="button" onClick={onConfirm} disabled={busy} className="btn btn-danger">
          {busy ? "Deleting…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
