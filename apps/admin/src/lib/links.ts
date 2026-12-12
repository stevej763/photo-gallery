// Links to the public site. PUBLIC_SITE_URL is read at runtime on the server (never NEXT_PUBLIC_*:
// Compose sets env at runtime, after the build), and passed to client components as a prop.

export function publicSiteUrl() {
  return (process.env.PUBLIC_SITE_URL ?? "http://localhost:3002").replace(/\/+$/, "");
}

/** The address to share for a collection. */
export function collectionUrl(slug: string) {
  return `${publicSiteUrl()}/collections/${encodeURIComponent(slug)}`;
}
