// The site's name and its public address.

export const SITE_NAME = "Steve’s Photos";
export const SITE_DESCRIPTION = "Photography by Steve.";

/**
 * An absolute URL on the public site, for anything read off the site: link previews (og:image must be
 * absolute), robots.txt and the sitemap. PUBLIC_SITE_URL is set by Compose at runtime, so only call this
 * while rendering a request (pages that call cookies() or connection()), never at build time.
 */
export function siteUrl(path = "/") {
  const base = (process.env.PUBLIC_SITE_URL ?? "http://localhost:3002").replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
