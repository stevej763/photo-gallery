import type { Photo } from "@/lib/api";
import { imageUrl, srcSet } from "@/lib/images";
import { aspectRatio, packRows, rowWidthFraction, type PackOptions } from "@/lib/justify";

/**
 * The rows are packed on the server for four representative content widths, and CSS shows the one that
 * matches the screen. Each row is a flex container whose items grow by their aspect ratio, so a layout
 * stays exact as the window stretches between those widths, with no measuring and no layout shift.
 * Images in the hidden layouts are display: none, so lazy loading never fetches them.
 */
type Layout = {
  className: string;
  options: PackOptions;
  /** Side padding at this layout, for the sizes attribute. */
  pagePad: number;
  /** Set when the content no longer grows with the viewport (the 1440px max width). */
  fixedWidth?: number;
};

const LAYOUTS: Layout[] = [
  { className: "flex sm:hidden", options: { containerWidth: 358, targetHeight: 200, gap: 8, maxPerRow: 2 }, pagePad: 16 },
  { className: "hidden sm:flex lg:hidden", options: { containerWidth: 688, targetHeight: 260, gap: 12 }, pagePad: 40 },
  { className: "hidden lg:flex wide:hidden", options: { containerWidth: 1120, targetHeight: 320, gap: 12 }, pagePad: 40 },
  { className: "hidden wide:flex", options: { containerWidth: 1360, targetHeight: 320, gap: 12 }, pagePad: 40, fixedWidth: 1360 },
];

/** The rendered width of an image that takes `fraction` of the content width. */
function sizesFor(layout: Layout, fraction: number) {
  if (layout.fixedWidth) return `${Math.ceil(fraction * layout.fixedWidth)}px`;
  return `calc(${(fraction * 100).toFixed(2)}vw - ${(fraction * 2 * layout.pagePad).toFixed(1)}px)`;
}

export function photoAlt(photo: Photo, index: number, total: number) {
  return photo.caption?.trim() || `Photo ${index + 1} of ${total}`;
}

export function JustifiedGrid({
  photos,
  slug,
  hrefFor,
}: {
  photos: Photo[];
  slug: string;
  hrefFor: (photo: Photo) => string;
}) {
  const numbered = photos.map((photo, index) => ({ ...photo, index }));
  return (
    <div>
      {LAYOUTS.map((layout) => (
        <div key={layout.className} className={`${layout.className} flex-col gap-(--grid-gap)`}>
          {packRows(numbered, layout.options).map((row) => (
            <div
              key={row.items[0].id}
              className="flex gap-(--grid-gap)"
              style={{ maxWidth: `${rowWidthFraction(row, layout.options) * 100}%` }}
            >
              {row.items.map((photo) => {
                const ratio = aspectRatio(photo);
                const fraction = (ratio * row.height) / layout.options.containerWidth;
                return (
                  <a
                    key={photo.id}
                    href={hrefFor(photo)}
                    data-photo-id={photo.id}
                    className="block min-w-0 transition-opacity hover:opacity-90"
                    style={{ flex: `${ratio} 1 0%` }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- the API generates the sizes; next/image would resize again */}
                    <img
                      src={imageUrl(slug, photo.id, "grid-small")}
                      srcSet={srcSet(slug, photo, ["grid-small", "grid"])}
                      sizes={sizesFor(layout, fraction)}
                      width={photo.width}
                      height={photo.height}
                      alt={photoAlt(photo, photo.index, photos.length)}
                      loading="lazy"
                      decoding="async"
                      className="block h-auto w-full"
                      style={{ aspectRatio: `${photo.width} / ${photo.height}`, backgroundColor: photo.dominantColor ?? "var(--color-soft)" }}
                    />
                  </a>
                );
              })}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
