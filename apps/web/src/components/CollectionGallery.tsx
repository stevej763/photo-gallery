"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Photo } from "@/lib/api";
import { PhotoViewer } from "./PhotoViewer";

/**
 * Wraps a collection's grid and opens the viewer for ?photo=<id>. Opening pushes a history entry, so Back
 * closes the viewer and the address can be shared; moving between photos replaces it. The grid's links
 * already point at ?photo=<id>, so they work as plain links too (open in a new tab, or without JavaScript).
 */
export function CollectionGallery({
  photos,
  slug,
  title,
  allowDownloads,
  children,
}: {
  photos: Photo[];
  slug: string;
  title: string;
  allowDownloads: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const photoId = useSearchParams().get("photo");
  const index = photoId ? photos.findIndex((photo) => photo.id === photoId) : -1;
  /** True while the open viewer has a history entry of its own that Back would remove. */
  const pushed = useRef(false);
  /** The photo whose grid link gets focus back when the viewer closes. */
  const opener = useRef<string | null>(null);

  const showPhoto = useCallback((nextIndex: number) => {
    window.history.replaceState(null, "", `?photo=${encodeURIComponent(photos[nextIndex].id)}`);
  }, [photos]);

  const close = useCallback(() => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else {
      // Opened from a shared link: there is no entry of ours to go back to.
      window.history.replaceState(null, "", pathname);
    }
  }, [pathname]);

  function onGridClick(event: React.MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[data-photo-id]");
    if (!link) return;
    event.preventDefault();
    opener.current = link.dataset.photoId ?? null;
    pushed.current = true;
    window.history.pushState(null, "", `?photo=${encodeURIComponent(link.dataset.photoId ?? "")}`);
  }

  // Remember which photo to return to, and give focus back to it when the viewer closes.
  const open = index >= 0;
  const lastOpen = useRef<string | null>(null);
  useEffect(() => {
    if (open) {
      lastOpen.current = photos[index].id;
      return;
    }
    const returnTo = opener.current ?? lastOpen.current;
    opener.current = null;
    lastOpen.current = null;
    if (!returnTo) return;
    const links = document.querySelectorAll<HTMLElement>(`a[data-photo-id="${CSS.escape(returnTo)}"]`);
    // The grid renders one layout per screen size; focus the one that is showing.
    Array.from(links).find((link) => link.offsetParent !== null)?.focus({ preventScroll: true });
  }, [open, index, photos]);

  return (
    <>
      <div onClick={onGridClick}>{children}</div>
      {open && (
        <PhotoViewer
          photos={photos}
          index={index}
          slug={slug}
          title={title}
          allowDownloads={allowDownloads}
          onClose={close}
          onShow={showPhoto}
        />
      )}
    </>
  );
}
