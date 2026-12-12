"use client";

import { useEffect, useRef, useState } from "react";
import type { Photo } from "@/lib/api";
import { Check, Grip, Star } from "../icons";
import type { UploadItem } from "./useUploads";

const DRAG_THRESHOLD = 6;
const EDGE_SCROLL_ZONE = 80;

/** Moves one id to a new index, returning a new array. */
export function moveId(ids: string[], id: string, toIndex: number) {
  const from = ids.indexOf(id);
  if (from < 0 || from === toIndex) return ids;
  const next = ids.filter((other) => other !== id);
  next.splice(Math.max(0, Math.min(toIndex, next.length)), 0, id);
  return next;
}

type DragState = { id: string; pointerId: number; startX: number; startY: number; active: boolean; viaHandle: boolean };

/**
 * Square tiles. Reorder by dragging a tile with the mouse, dragging the handle on touch screens, or
 * focusing the handle and using the arrow keys (Home and End jump to the ends). In select mode a click
 * picks a photo instead.
 */
export function PhotoGrid({
  photos,
  coverId,
  openId,
  selecting,
  picked,
  uploads,
  onOpen,
  onTogglePick,
  onMove,
  onCommit,
  onRetryUpload,
  onRemoveUpload,
}: {
  photos: Photo[];
  coverId: string | null;
  openId: string | null;
  selecting: boolean;
  picked: Set<string>;
  uploads: UploadItem[];
  onOpen: (id: string) => void;
  onTogglePick: (id: string) => void;
  /** Live reorder while dragging or pressing arrow keys. */
  onMove: (ids: string[]) => void;
  /** Save the order: right away after a drag, a moment after the last arrow key. */
  onCommit: (when: "now" | "soon") => void;
  onRetryUpload: (key: string) => void;
  onRemoveUpload: (key: string) => void;
}) {
  const ids = photos.map((photo) => photo.id);
  const drag = useRef<DragState | null>(null);
  const suppressClick = useRef(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const gripRefs = useRef(new Map<string, HTMLButtonElement>());
  /** The handle to focus again after the next render: moving a tile in the DOM can drop its focus. */
  const refocusId = useRef<string | null>(null);

  useEffect(() => {
    if (!refocusId.current) return;
    gripRefs.current.get(refocusId.current)?.focus();
    refocusId.current = null;
  });

  function onPointerDown(event: React.PointerEvent<HTMLElement>, id: string, viaHandle: boolean) {
    if (selecting || event.button !== 0) return;
    // On touch screens a tile swipe scrolls the page; only the handle drags.
    if (!viaHandle && event.pointerType !== "mouse") return;
    drag.current = { id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, active: false, viaHandle };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLElement>) {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    if (!state.active) {
      if (Math.hypot(event.clientX - state.startX, event.clientY - state.startY) < DRAG_THRESHOLD) return;
      state.active = true;
      setDraggingId(state.id);
    }
    if (event.clientY < EDGE_SCROLL_ZONE) window.scrollBy(0, -16);
    else if (event.clientY > window.innerHeight - EDGE_SCROLL_ZONE) window.scrollBy(0, 16);
    const over = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-tile-id]");
    const overId = over?.dataset.tileId;
    if (overId && overId !== state.id) onMove(moveId(ids, state.id, ids.indexOf(overId)));
  }

  function onPointerEnd(event: React.PointerEvent<HTMLElement>, cancelled: boolean) {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    drag.current = null;
    if (!state.active) return;
    // The click that follows a tile drag's pointerup must not open the photo. (A handle drag has no tile click.)
    suppressClick.current = !cancelled && !state.viaHandle;
    setDraggingId(null);
    onCommit("now");
    const position = ids.indexOf(state.id) + 1;
    setAnnouncement(`Photo moved to position ${position} of ${ids.length}.`);
  }

  function onTileClick(id: string) {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (selecting) onTogglePick(id);
    else onOpen(id);
  }

  function onGripKeyDown(event: React.KeyboardEvent, id: string) {
    const index = ids.indexOf(id);
    const target =
      event.key === "ArrowLeft" || event.key === "ArrowUp" ? index - 1
        : event.key === "ArrowRight" || event.key === "ArrowDown" ? index + 1
          : event.key === "Home" ? 0
            : event.key === "End" ? ids.length - 1
              : null;
    if (target === null) return;
    event.preventDefault();
    const clamped = Math.max(0, Math.min(ids.length - 1, target));
    if (clamped === index) return;
    onMove(moveId(ids, id, clamped));
    onCommit("soon");
    refocusId.current = id;
    setAnnouncement(`Photo moved to position ${clamped + 1} of ${ids.length}.`);
  }

  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2.5">
        {photos.map((photo, index) => {
          const isCover = photo.id === coverId;
          const isPicked = picked.has(photo.id);
          const isOpen = photo.id === openId;
          const handlers = {
            onPointerMove,
            onPointerUp: (event: React.PointerEvent<HTMLElement>) => onPointerEnd(event, false),
            onPointerCancel: (event: React.PointerEvent<HTMLElement>) => onPointerEnd(event, true),
          };
          return (
            <li key={photo.id} data-tile-id={photo.id} className={`group relative ${draggingId === photo.id ? "z-10 opacity-60" : ""}`}>
              <button
                type="button"
                onClick={() => onTileClick(photo.id)}
                onPointerDown={(event) => onPointerDown(event, photo.id, false)}
                {...handlers}
                aria-label={`Photo ${index + 1}${isCover ? ", cover" : ""}${photo.caption ? `: ${photo.caption}` : ""}`}
                aria-pressed={selecting ? isPicked : undefined}
                aria-current={!selecting && isOpen ? "true" : undefined}
                className={`block aspect-square w-full overflow-hidden rounded-md select-none ${
                  isOpen && !selecting ? "outline-3 outline-offset-2 outline-accent" : ""
                } ${selecting && isPicked ? "outline-3 outline-offset-2 outline-accent" : ""}`}
                style={{ backgroundColor: photo.dominantColor ?? "var(--color-track)" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail from the API */}
                <img
                  src={`/api/admin/photos/${photo.id}/thumbnail`}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  className={`size-full object-cover transition-opacity ${selecting && !isPicked ? "opacity-80" : ""}`}
                />
              </button>

              {isCover && (
                <span className="pointer-events-none absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-[rgb(22_21_15/.78)] px-2 py-[3px] text-xs font-medium text-white">
                  <Star size={12} strokeWidth={2} /> Cover
                </span>
              )}

              {selecting ? (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-2 right-2 flex size-6 items-center justify-center rounded-full border-2 ${
                    isPicked ? "border-accent bg-accent text-white" : "border-white bg-[rgb(22_21_15/.35)]"
                  }`}
                >
                  {isPicked && <Check size={14} strokeWidth={2.5} />}
                </span>
              ) : (
                <button
                  type="button"
                  ref={(element) => {
                    if (element) gripRefs.current.set(photo.id, element);
                    else gripRefs.current.delete(photo.id);
                  }}
                  aria-label={`Reorder photo ${index + 1} of ${photos.length}. Use the arrow keys, or drag.`}
                  onPointerDown={(event) => onPointerDown(event, photo.id, true)}
                  {...handlers}
                  onKeyDown={(event) => onGripKeyDown(event, photo.id)}
                  className="absolute top-1.5 right-1.5 flex size-7 touch-none items-center justify-center rounded-md bg-white/90 text-ink opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:size-9 pointer-coarse:opacity-100"
                >
                  <Grip />
                </button>
              )}
            </li>
          );
        })}

        {uploads.map((upload) => (
          <li key={upload.key} className="relative flex aspect-square flex-col justify-end rounded-md bg-track p-2.5">
            {upload.status === "failed" ? (
              <>
                <span className="mb-1 truncate text-xs text-muted" title={upload.file.name}>{upload.file.name}</span>
                <span role="alert" className="mb-2 line-clamp-3 text-[13px] leading-snug text-danger">{upload.error}</span>
                <span className="flex gap-1">
                  <button type="button" onClick={() => onRetryUpload(upload.key)} className="btn btn-secondary min-h-9 flex-1 px-2 text-[13px]">Retry</button>
                  <button type="button" onClick={() => onRemoveUpload(upload.key)} aria-label={`Remove ${upload.file.name}`} className="btn btn-ghost min-h-9 px-2 text-[13px] text-muted">Remove</button>
                </span>
              </>
            ) : (
              <>
                <span className="mb-2 text-[13px] text-muted">{upload.status === "uploading" ? "Uploading…" : "Waiting…"}</span>
                <span className="block h-1 rounded-sm bg-[#D9D6CD]">
                  <span className="block h-1 rounded-sm bg-accent transition-[width]" style={{ width: `${Math.round(upload.progress * 100)}%` }} />
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="sr-only">{announcement}</p>
    </>
  );
}
