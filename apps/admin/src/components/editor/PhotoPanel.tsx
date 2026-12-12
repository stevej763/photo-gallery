"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { deletePhotosAction, movePhotosAction, setCoverAction, updateCaptionAction } from "@/app/actions";
import type { Photo } from "@/lib/api";
import { ConfirmDialog } from "../ConfirmDialog";
import { ChevronLeft, ChevronRight, Close, Star, Trash } from "../icons";

export type CollectionOption = { id: string; title: string };

const uploadedDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The selected photo: caption, cover, move, delete. Replaces the settings panel while open. */
export function PhotoPanel({
  collectionId,
  collectionTitle,
  photo,
  index,
  total,
  isCover,
  otherCollections,
  onShow,
  onClose,
}: {
  collectionId: string;
  collectionTitle: string;
  photo: Photo;
  index: number;
  total: number;
  isCover: boolean;
  otherCollections: CollectionOption[];
  onShow: (index: number) => void;
  onClose: () => void;
}) {
  const [caption, setCaption] = useState(photo.caption ?? "");
  const [savedCaption, setSavedCaption] = useState(photo.caption ?? "");
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const dirty = caption.trim() !== savedCaption.trim();

  // Showing another photo (previous, next, or a tile click) starts its fields afresh.
  const [shownId, setShownId] = useState(photo.id);
  if (photo.id !== shownId) {
    setShownId(photo.id);
    setCaption(photo.caption ?? "");
    setSavedCaption(photo.caption ?? "");
    setMessage(null);
  }

  // Opening the panel moves focus here, so keyboard and screen reader users land in it. Previous and
  // next keep focus on their buttons, so they can be pressed again.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  /** Saves a changed caption before leaving this photo, so typing isn't lost by moving on. */
  function leave(then: () => void) {
    if (!dirty) return then();
    startTransition(async () => {
      const result = await updateCaptionAction(collectionId, photo.id, caption);
      if (result.error) setMessage({ text: result.error, error: true });
      else then();
    });
  }

  function run(action: () => Promise<{ error?: string }>, success: string, after?: () => void) {
    setMessage(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        setMessage({ text: result.error, error: true });
      } else {
        setMessage({ text: success });
        after?.();
      }
    });
  }

  function saveCaption(event: React.FormEvent) {
    event.preventDefault();
    run(() => updateCaptionAction(collectionId, photo.id, caption), "Caption saved.", () => setSavedCaption(caption));
  }

  function move(event: React.ChangeEvent<HTMLSelectElement>) {
    const target = otherCollections.find((option) => option.id === event.target.value);
    event.target.value = "";
    if (!target) return;
    run(() => movePhotosAction(collectionId, [photo.id], target.id), `Moved to ${target.title}.`, onClose);
  }

  function confirmDelete() {
    setDeleteError(null);
    startTransition(async () => {
      const result = await deletePhotosAction(collectionId, [photo.id]);
      if (result.error) {
        setDeleteError(result.error);
      } else {
        setConfirmingDelete(false);
        onClose();
      }
    });
  }

  return (
    <form onSubmit={saveCaption} className="card flex flex-col gap-[18px] px-6 pt-5 pb-6" aria-labelledby="photo-panel-title">
      <div className="flex items-center justify-between">
        <h2 id="photo-panel-title" ref={headingRef} tabIndex={-1} className="text-lg font-semibold focus:outline-none">
          Photo {index + 1} of {total}
        </h2>
        <div className="flex gap-0.5">
          <button type="button" aria-label="Previous photo" disabled={index === 0 || pending}
            onClick={() => leave(() => onShow(index - 1))} className="btn btn-ghost btn-icon">
            <ChevronLeft size={20} />
          </button>
          <button type="button" aria-label="Next photo" disabled={index === total - 1 || pending}
            onClick={() => leave(() => onShow(index + 1))} className="btn btn-ghost btn-icon">
            <ChevronRight size={20} />
          </button>
          <button type="button" aria-label="Close photo details" disabled={pending} onClick={() => leave(onClose)} className="btn btn-ghost btn-icon">
            <Close size={20} />
          </button>
        </div>
      </div>

      {/* eslint-disable-next-line @next/next/no-img-element -- display size from the API */}
      <img
        src={`/api/admin/photos/${photo.id}/display`}
        alt=""
        className="w-full rounded-md object-contain"
        style={{ aspectRatio: `${photo.width} / ${photo.height}`, maxHeight: 360, backgroundColor: photo.dominantColor ?? "var(--color-track)" }}
      />

      <div>
        <label htmlFor="photo-caption" className="field-label">
          Caption <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id="photo-caption" rows={3} maxLength={10000} value={caption} onChange={(event) => setCaption(event.target.value)}
          aria-describedby="photo-caption-hint" className="field resize-y" />
        <p id="photo-caption-hint" className="field-hint">Shown under the photo in the viewer, and read out by screen readers.</p>
      </div>

      <p className="text-[13px] text-muted">
        {photo.originalWidth} × {photo.originalHeight} · uploaded {uploadedDate.format(new Date(photo.createdAt))}
        {photo.originalFilename && <span className="block truncate" title={photo.originalFilename}>{photo.originalFilename}</span>}
      </p>

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={isCover || pending} className="btn btn-secondary"
          onClick={() => run(() => setCoverAction(collectionId, photo.id), "This photo is now the cover.")}>
          <Star /> {isCover ? "Cover photo" : "Make cover"}
        </button>
        <label htmlFor="photo-move" className="sr-only">Move to collection</label>
        <select id="photo-move" defaultValue="" onChange={move} disabled={pending || otherCollections.length === 0} className="field w-auto flex-1">
          <option value="" disabled>Move to…</option>
          {otherCollections.map((option) => <option key={option.id} value={option.id}>{option.title}</option>)}
        </select>
      </div>

      <button type="submit" disabled={pending || !dirty} className="btn btn-primary">
        {pending ? "Saving…" : "Save caption"}
      </button>
      <p aria-live="polite" className={`-mt-2 min-h-5 text-center text-sm ${message?.error ? "text-danger" : "text-muted"}`}>
        {message?.text ?? ""}
      </p>

      <div className="border-t border-line pt-4">
        <button type="button" onClick={() => setConfirmingDelete(true)} disabled={pending} className="btn btn-danger-text">
          <Trash /> Delete photo
        </button>
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        title="Delete this photo?"
        busy={pending}
        error={deleteError}
        confirmLabel="Delete photo"
        onConfirm={confirmDelete}
        onCancel={() => {
          setConfirmingDelete(false);
          setDeleteError(null);
        }}
      >
        <p>
          Photo {index + 1}{photo.originalFilename ? ` (${photo.originalFilename})` : ""} will be deleted from {collectionTitle}, with all its sizes.
        </p>
      </ConfirmDialog>
    </form>
  );
}
