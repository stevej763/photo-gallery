import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getPublicCollections } from "@/lib/api";
import { siteUrl } from "@/lib/site";

/** The homepage, the About page and the public collections. Unlisted and private collections are never listed. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // Rendered per request: the collections change, and PUBLIC_SITE_URL is only set at runtime.
  const collections = await getPublicCollections();
  return [
    { url: siteUrl("/") },
    { url: siteUrl("/about") },
    ...collections.map((collection) => ({ url: siteUrl(`/collections/${collection.slug}`) })),
  ];
}
