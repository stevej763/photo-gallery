"use client";

import { useCallback, useEffect, useState } from "react";

type Tag = { id: string; slug: string; label: string };
type Photo = { id: string; width: number; height: number; tags?: Tag[] };

export function PhotoLightbox({
  photos,
  apiBaseUrl,
  collectionSlug,
}: {
  photos: Photo[];
  apiBaseUrl: string;
  collectionSlug: string;
}) {
  const [index, setIndex] = useState<number | null>(null);
  const thumbnailUrl = (photo: Photo) => `${apiBaseUrl}/api/v1/collections/${collectionSlug}/photos/${photo.id}/thumbnail`;
  const fullUrl = (photo: Photo) => `${apiBaseUrl}/api/v1/collections/${collectionSlug}/photos/${photo.id}/display`;

  const close = useCallback(() => setIndex(null), []);
  const showPrev = useCallback(() => setIndex((i) => (i === null ? i : (i - 1 + photos.length) % photos.length)), [photos.length]);
  const showNext = useCallback(() => setIndex((i) => (i === null ? i : (i + 1) % photos.length)), [photos.length]);

  useEffect(() => {
    if (index === null) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
      if (event.key === "ArrowLeft") showPrev();
      if (event.key === "ArrowRight") showNext();
    }
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [index, close, showPrev, showNext]);

  const current = index === null ? null : photos[index];

  return (
    <>
      <div className="photoGrid">
        {photos.map((photo, photoIndex) => (
          <button
            key={photo.id}
            type="button"
            className="photoGridItem"
            onClick={() => setIndex(photoIndex)}
            aria-label="Open photo"
          >
            <img src={thumbnailUrl(photo)} alt="" width={photo.width} height={photo.height} loading="lazy" />
          </button>
        ))}
      </div>

      {current && (
        <div className="lightbox" role="dialog" aria-modal="true" onClick={close}>
          <button type="button" className="lightboxClose" onClick={close} aria-label="Close">
            ×
          </button>
          {photos.length > 1 && (
            <>
              <button
                type="button"
                className="lightboxNav lightboxPrev"
                onClick={(event) => { event.stopPropagation(); showPrev(); }}
                aria-label="Previous photo"
              >
                ‹
              </button>
              <button
                type="button"
                className="lightboxNav lightboxNext"
                onClick={(event) => { event.stopPropagation(); showNext(); }}
                aria-label="Next photo"
              >
                ›
              </button>
            </>
          )}
          <figure className="lightboxFigure" onClick={(event) => event.stopPropagation()}>
            <img className="lightboxImage" src={fullUrl(current)} alt="" />
            {current.tags && current.tags.length > 0 && (
              <figcaption className="lightboxTags">
                {current.tags.map((tag) => (
                  <a key={tag.id} href={`/tags/${tag.slug}`} className="photoTag">{tag.label}</a>
                ))}
              </figcaption>
            )}
          </figure>
        </div>
      )}
    </>
  );
}
