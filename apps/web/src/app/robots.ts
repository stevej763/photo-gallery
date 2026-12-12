import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { siteUrl } from "@/lib/site";

/**
 * Everything may be crawled: unlisted and private collections are kept out of search by noindex (on their pages
 * and images), not by listing them here, which would publish their addresses.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection(); // PUBLIC_SITE_URL is only set at runtime.
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: siteUrl("/sitemap.xml"),
  };
}
