import type { Metadata } from "next";
import type { CoverPhoto } from "@/lib/api";
import { imageUrl, variantSize } from "@/lib/images";
import { SITE_NAME, siteUrl } from "@/lib/site";

/**
 * Link previews (Open Graph and Twitter cards): what WhatsApp, iMessage, Slack and the like show for a shared link.
 * The image is the cover at the grid size (1200px long edge), loaded through this site's image route.
 */
export function linkPreview({
  title,
  description,
  path,
  slug,
  cover,
}: {
  title: string;
  description?: string;
  path: string;
  /** With cover: the collection the cover belongs to. Leave both out for a preview without an image. */
  slug?: string;
  cover?: CoverPhoto | null;
}): Pick<Metadata, "openGraph" | "twitter"> {
  const image = slug && cover
    ? { url: siteUrl(imageUrl(slug, cover.id, "grid")), ...variantSize(cover, "grid"), alt: "" }
    : null;
  return {
    openGraph: {
      title,
      description,
      url: siteUrl(path),
      siteName: SITE_NAME,
      type: "website",
      images: image ? [image] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: image ? [image.url] : undefined,
    },
  };
}
