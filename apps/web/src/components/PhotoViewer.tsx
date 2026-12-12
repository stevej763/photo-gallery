"use client";

import { useEffect, useRef, useState } from "react";
import type { Photo } from "@/lib/api";
import { downloadUrl, imageUrl, srcSet } from "@/lib/images";
import { ChevronLeft, ChevronRight, Close, Download } from "./icons";

const SWIPE_DISTANCE = 40;
/** The photo is at most the screen's width (less the arrow columns from sm up): phones pick the 1200px size. */
const VIEWER_SIZES = "(max-width: 639px) 100vw, calc(100vw - 208px)";
const PHONE_QUERY = "(max-width: 639px)";

const roundButton =
  "inline-flex min-h-(--touch-min) items-center justify-center gap-2 rounded-full bg-viewer-button text-small text-viewer-ink transition-colors hover:bg-viewer-button-hover focus-visible:outline-viewer-ink";

/** The full-screen photo viewer (always dark). Open and close it through CollectionGallery. */
export function PhotoViewer({
  photos,
  index,
  slug,
  title,
  allowDownloads,
  onClose,
  onShow,
}: {
  photos: Photo[];
  index: number;
  slug: string;
  title: string;
  allowDownloads: boolean;
  onClose: () => void;
  onShow: (index: number) => void;
}) {
  const photo = photos[index];
  const total = photos.length;
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const filmstripRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const [controlsHidden, setControlsHidden] = useState(false);

  const showPrevious = () => onShow((index - 1 + total) % total);
  const showNext = () => onShow((index + 1) % total);

  // Focus moves into the dialog when it opens; the page behind stops scrolling (its position is kept).
  useEffect(() => {
    closeRef.current?.focus();
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        onShow((index - 1 + total) % total);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onShow((index + 1) % total);
      } else if (event.key === "Tab") {
        trapFocus(event, dialogRef.current);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [index, total, onClose, onShow]);

  // Preload the neighbours so previous and next show straight away.
  useEffect(() => {
    if (total < 2) return;
    for (const neighbour of [photos[(index + 1) % total], photos[(index - 1 + total) % total]]) {
      // The same srcset and sizes as the shown image, so the browser preloads the size it will use.
      const preload = new Image();
      preload.sizes = VIEWER_SIZES;
      preload.srcset = srcSet(slug, neighbour, ["grid", "display"]);
      preload.src = imageUrl(slug, neighbour.id, "display");
    }
  }, [index, photos, slug, total]);

  useEffect(() => {
    filmstripRef.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [index]);

  function onTouchStart(event: React.TouchEvent) {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
    swiped.current = false;
  }

  function onTouchEnd(event: React.TouchEvent) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || total < 2) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) {
      swiped.current = true;
      if (dx < 0) showNext();
      else showPrevious();
    }
  }

  /** On phones a tap on the photo hides or shows the controls. */
  function onStageClick() {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    if (window.matchMedia(PHONE_QUERY).matches) setControlsHidden((hidden) => !hidden);
  }

  const ratio = photo.width > 0 && photo.height > 0 ? photo.width / photo.height : 1;
  const caption = photo.caption?.trim();
  const fade = `transition-opacity duration-200 ${controlsHidden ? "pointer-events-none opacity-0" : "opacity-100"}`;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${title}: photo viewer`}
      className="fixed inset-0 z-50 flex flex-col bg-viewer-bg font-ui text-viewer-ink"
    >
      <div className={`flex h-16 flex-none items-center gap-2 px-3 sm:h-[72px] sm:px-6 ${fade}`}>
        <p className="order-2 flex-1 truncate text-center text-body sm:order-1 sm:text-left">
          <span className="hidden sm:inline">{title}</span>
          <span className="text-viewer-ink sm:ml-3 sm:text-viewer-muted">
            {index + 1} / {total}
          </span>
        </p>
        {allowDownloads ? (
          <a
            href={downloadUrl(slug, photo.id)}
            download
            className={`${roundButton} order-3 w-(--touch-min) sm:order-2 sm:w-auto sm:px-[18px]`}
          >
            <Download size={18} />
            <span className="max-sm:sr-only">Download</span>
          </a>
        ) : (
          <span aria-hidden="true" className="order-3 w-(--touch-min) sm:hidden" />
        )}
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className={`${roundButton} order-1 w-(--touch-min) sm:order-3`}>
          <Close size={20} />
        </button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center sm:px-[104px]"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onClick={onStageClick}
      >
        <div className="flex size-full items-center justify-center [container-type:size]">
          <div
            className="relative"
            style={{
              aspectRatio: `${ratio}`,
              width: `min(100cqw, 100cqh * ${ratio})`,
              backgroundColor: photo.dominantColor ?? "transparent",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- the API generates the sizes (1200px and 2048px) */}
            <img
              key={photo.id}
              src={imageUrl(slug, photo.id, "display")}
              srcSet={srcSet(slug, photo, ["grid", "display"])}
              sizes={VIEWER_SIZES}
              alt={caption || `Photo ${index + 1} of ${total}`}
              width={photo.width}
              height={photo.height}
              className="block size-full object-contain"
            />
          </div>
        </div>
        {total > 1 && (
          <>
            <button type="button" onClick={(event) => { event.stopPropagation(); showPrevious(); }} aria-label="Previous photo"
              className={`${roundButton} absolute top-1/2 left-6 size-14 -translate-y-1/2 max-sm:pointer-coarse:hidden max-sm:left-2 ${fade}`}>
              <ChevronLeft size={26} />
            </button>
            <button type="button" onClick={(event) => { event.stopPropagation(); showNext(); }} aria-label="Next photo"
              className={`${roundButton} absolute top-1/2 right-6 size-14 -translate-y-1/2 max-sm:pointer-coarse:hidden max-sm:right-2 ${fade}`}>
              <ChevronRight size={26} />
            </button>
          </>
        )}
      </div>

      <div className={`flex flex-none flex-col items-center gap-4 px-5 pt-4 pb-9 text-center sm:px-6 sm:pt-5 sm:pb-6 ${fade}`}>
        {caption && <p className="text-body text-viewer-caption">{caption}</p>}
        <p className="text-[13px] text-viewer-muted sm:hidden">
          {total > 1 ? "Swipe for the next photo · tap to hide controls" : "Tap to hide controls"}
        </p>
        {total > 1 && (
          <div ref={filmstripRef} className="hidden max-w-full gap-2 overflow-x-auto p-1 sm:flex">
            {photos.map((item, itemIndex) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onShow(itemIndex)}
                aria-label={`Photo ${itemIndex + 1}`}
                aria-current={itemIndex === index ? "true" : undefined}
                className={`h-11 w-[60px] flex-none overflow-hidden rounded-[3px] p-0 transition-opacity ${
                  itemIndex === index ? "outline-2 outline-offset-2 outline-viewer-ink" : "opacity-55 hover:opacity-100"
                }`}
                style={{ backgroundColor: item.dominantColor ?? undefined }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- admin-sized thumbnail from the API */}
                <img src={imageUrl(slug, item.id, "thumbnail")} alt="" loading="lazy" className="size-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      <p aria-live="polite" className="sr-only">
        {`Photo ${index + 1} of ${total}${caption ? `: ${caption}` : ""}`}
      </p>
    </div>
  );
}

/** Keeps Tab and Shift+Tab inside the dialog. */
function trapFocus(event: KeyboardEvent, dialog: HTMLElement | null) {
  if (!dialog) return;
  const focusable = Array.from(dialog.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"))
    .filter((element) => element.offsetParent !== null);
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  } else if (!dialog.contains(document.activeElement)) {
    event.preventDefault();
    first.focus();
  }
}
