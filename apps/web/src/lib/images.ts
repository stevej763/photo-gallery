// Image URLs and srcsets. Images always load through this app's own route,
// /collections/[slug]/photos/[photoId]/[variant], which forwards the private-collection cookie.

export type ImageVariant = "thumbnail" | "grid-small" | "grid" | "display";

/** Long edge in px of each variant, as the API generates them. */
const LONG_EDGE: Record<ImageVariant, number> = { thumbnail: 480, "grid-small": 600, grid: 1200, display: 2048 };

type Sized = { width: number; height: number };

export function imageUrl(slug: string, photoId: string, variant: ImageVariant) {
  return `/collections/${encodeURIComponent(slug)}/photos/${encodeURIComponent(photoId)}/${variant}`;
}

export function downloadUrl(slug: string, photoId: string) {
  return `/collections/${encodeURIComponent(slug)}/photos/${encodeURIComponent(photoId)}/download`;
}

/** The variant's actual pixel width. Sizes are relative to the display image's (the API never scales up). */
function variantWidth(photo: Sized, variant: ImageVariant) {
  const longest = Math.max(photo.width, photo.height);
  if (longest <= 0) return LONG_EDGE[variant];
  return Math.round(photo.width * Math.min(1, LONG_EDGE[variant] / longest));
}

/** The variant's actual size in px (for link previews, which want the image's dimensions). */
export function variantSize(photo: Sized, variant: ImageVariant) {
  const width = variantWidth(photo, variant);
  const height = photo.width > 0 ? Math.round((photo.height * width) / photo.width) : width;
  return { width, height };
}

/** A srcset with accurate width descriptors, skipping variants no wider than the previous one. */
export function srcSet(slug: string, photo: Sized & { id: string }, variants: ImageVariant[]) {
  const entries: string[] = [];
  let previous = 0;
  for (const variant of variants) {
    const width = variantWidth(photo, variant);
    if (width <= previous) continue;
    entries.push(`${imageUrl(slug, photo.id, variant)} ${width}w`);
    previous = width;
  }
  return entries.join(", ");
}
