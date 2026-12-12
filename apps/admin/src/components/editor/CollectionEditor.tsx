"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deletePhotosAction, movePhotosAction, reorderPhotosAction } from "@/app/actions";
import type { Collection, Photo } from "@/lib/api";
import { ConfirmDialog } from "../ConfirmDialog";
import { Trash } from "../icons";
import { PhotoGrid } from "./PhotoGrid";
import { PhotoPanel, type CollectionOption } from "./PhotoPanel";
import { SettingsPanel } from "./SettingsPanel";
import { DropZone, UploadProgress } from "./UploadArea";
import { useUploads } from "./useUploads";

const REORDER_SAVE_DELAY = 600;

/** The editor below the header: uploads, the photo grid, and the settings or photo panel. */
export function CollectionEditor({
  collection,
  photos: serverPhotos,
  otherCollections,
}: {
  collection: Collection;
  photos: Photo[];
  otherCollections: CollectionOption[];
}) {
  const router = useRouter();

  // The grid shows a local copy, so a drag reorders instantly; fresh server data replaces it.
  const [photos, setPhotos] = useState(serverPhotos);
  const [source, setSource] = useState(serverPhotos);
  if (serverPhotos !== source) {
    setSource(serverPhotos);
    setPhotos(serverPhotos);
  }

  const [openId, setOpenId] = useState<string | null>(null);
  const openIndex = openId ? photos.findIndex((photo) => photo.id === openId) : -1;
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const refresh = useCallback(() => router.refresh(), [router]);
  const uploads = useUploads(collection.id, refresh);

  // ---- Reorder

  const latestOrder = useRef<string[]>([]);
  const saveTimer = useRef<number | undefined>(undefined);

  function onMove(ids: string[]) {
    latestOrder.current = ids;
    const byId = new Map(photos.map((photo) => [photo.id, photo]));
    setPhotos(ids.map((id) => byId.get(id)!).filter(Boolean));
  }

  function onCommit(when: "now" | "soon") {
    window.clearTimeout(saveTimer.current);
    const save = () =>
      startTransition(async () => {
        const result = await reorderPhotosAction(collection.id, latestOrder.current);
        if (result.error) {
          setNotice({ text: result.error, error: true });
          refresh();
        }
      });
    if (when === "now") save();
    else saveTimer.current = window.setTimeout(save, REORDER_SAVE_DELAY);
  }

  // ---- Select mode

  function startSelecting() {
    setOpenId(null);
    setPicked(new Set());
    setSelecting(true);
    setNotice(null);
  }

  function stopSelecting() {
    setSelecting(false);
    setPicked(new Set());
  }

  function togglePick(id: string) {
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const pickedIds = photos.filter((photo) => picked.has(photo.id)).map((photo) => photo.id);
  const pickedLabel = `${pickedIds.length} ${pickedIds.length === 1 ? "photo" : "photos"}`;

  function moveSelected(event: React.ChangeEvent<HTMLSelectElement>) {
    const target = otherCollections.find((option) => option.id === event.target.value);
    event.target.value = "";
    if (!target || pickedIds.length === 0) return;
    startTransition(async () => {
      const result = await movePhotosAction(collection.id, pickedIds, target.id);
      if (result.error) setNotice({ text: result.error, error: true });
      else {
        setNotice({ text: `Moved ${pickedLabel} to ${target.title}.` });
        stopSelecting();
      }
    });
  }

  function deleteSelected() {
    setDeleteError(null);
    startTransition(async () => {
      const result = await deletePhotosAction(collection.id, pickedIds);
      if (result.error) setDeleteError(result.error);
      else {
        setConfirmingDelete(false);
        setNotice({ text: `Deleted ${pickedLabel}.` });
        stopSelecting();
      }
    });
  }

  const queued = uploads.items.some((item) => item.status !== "failed");

  return (
    <div className="flex flex-wrap items-start gap-8">
      <div className="min-w-0 flex-[999_1_560px]">
        <DropZone onFiles={uploads.add} />
        {queued && uploads.batch.total > 0 && (
          <UploadProgress
            current={Math.min(uploads.batch.done + 1, uploads.batch.total)}
            total={uploads.batch.total}
            progress={uploads.progress}
            onCancel={uploads.cancel}
          />
        )}

        <div className="mt-8 mb-3.5 flex min-h-11 flex-wrap items-center justify-between gap-3">
          {selecting ? (
            <>
              <p className="text-[15px] font-semibold" aria-live="polite">{pickedIds.length} selected</p>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="bulk-move" className="sr-only">Move selected photos to</label>
                <select id="bulk-move" defaultValue="" onChange={moveSelected} disabled={pending || pickedIds.length === 0 || otherCollections.length === 0}
                  className="field min-h-10 w-auto py-1.5 text-sm">
                  <option value="" disabled>Move to…</option>
                  {otherCollections.map((option) => <option key={option.id} value={option.id}>{option.title}</option>)}
                </select>
                <button type="button" onClick={() => setConfirmingDelete(true)} disabled={pending || pickedIds.length === 0}
                  className="btn btn-secondary min-h-10 text-sm text-danger">
                  <Trash /> Delete
                </button>
                <button type="button" onClick={stopSelecting} className="btn btn-ghost min-h-10 text-sm">Done</button>
              </div>
            </>
          ) : (
            <>
              <p className="text-[15px]">
                <strong className="font-semibold">{photos.length} {photos.length === 1 ? "photo" : "photos"}</strong>
                {photos.length > 0 && <span className="text-muted"> · drag to reorder, click to caption</span>}
              </p>
              {photos.length > 0 && (
                <button type="button" onClick={startSelecting} className="btn btn-secondary min-h-10 text-sm">Select</button>
              )}
            </>
          )}
        </div>

        {notice && (
          <p role={notice.error ? "alert" : "status"} className={`mb-3 text-sm ${notice.error ? "text-danger" : "text-muted"}`}>{notice.text}</p>
        )}

        {photos.length === 0 && uploads.items.length === 0 ? (
          <p className="rounded-card bg-card p-8 text-center text-muted">No photos yet. Drop some in above.</p>
        ) : (
          <PhotoGrid
            photos={photos}
            coverId={collection.cover?.id ?? null}
            openId={openIndex >= 0 ? openId : null}
            selecting={selecting}
            picked={picked}
            uploads={uploads.items}
            onOpen={(id) => {
              setNotice(null);
              setOpenId(id);
            }}
            onTogglePick={togglePick}
            onMove={onMove}
            onCommit={onCommit}
            onRetryUpload={uploads.retry}
            onRemoveUpload={uploads.remove}
          />
        )}
      </div>

      <aside className="w-full min-w-0 max-w-[380px] flex-[1_1_340px] lg:sticky lg:top-6">
        {openIndex >= 0 ? (
          <PhotoPanel
            collectionId={collection.id}
            collectionTitle={collection.title}
            photo={photos[openIndex]}
            index={openIndex}
            total={photos.length}
            isCover={photos[openIndex].id === collection.cover?.id}
            otherCollections={otherCollections}
            onShow={(index) => setOpenId(photos[index]?.id ?? null)}
            onClose={() => {
              const closing = openId;
              setOpenId(null);
              // Back to the tile that was open, for keyboard users.
              window.requestAnimationFrame(() =>
                document.querySelector<HTMLElement>(`[data-tile-id="${closing}"] button`)?.focus());
            }}
          />
        ) : (
          <SettingsPanel collection={collection} />
        )}
      </aside>

      <ConfirmDialog
        open={confirmingDelete}
        title={`Delete ${pickedLabel}?`}
        busy={pending}
        error={deleteError}
        confirmLabel={`Delete ${pickedLabel}`}
        onConfirm={deleteSelected}
        onCancel={() => {
          setConfirmingDelete(false);
          setDeleteError(null);
        }}
      >
        <p>The selected {pickedLabel} will be deleted from {collection.title}, with all their sizes.</p>
      </ConfirmDialog>
    </div>
  );
}
