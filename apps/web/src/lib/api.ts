// Server-side API client for the public site. Never import this from a client component: the API is
// only reachable on the internal network.

const API_BASE_URL = process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081";

export type Visibility = "PUBLIC" | "UNLISTED" | "PRIVATE";

/** The collection's cover: its chosen photo, or its first. Width and height are the display image's. */
export type CoverPhoto = { id: string; width: number; height: number; dominantColor: string | null };

export type Collection = {
  slug: string;
  title: string;
  description: string | null;
  visibility: Visibility;
  photoCount: number;
  homepage: boolean;
  allowDownloads: boolean;
  cover: CoverPhoto | null;
  locked: false;
};

/** A private collection seen without a valid PIN session: only its title. */
export type LockedCollection = { title: string; locked: true };

/** width and height are the display image's (2048px long edge, or the original if smaller). */
export type Photo = { id: string; width: number; height: number; caption: string | null; dominantColor: string | null };

export function accessCookieName(slug: string) {
  return `frame-collection-${slug}`;
}

function sessionHeaders(slug: string, token?: string): HeadersInit {
  return token ? { Cookie: `${accessCookieName(slug)}=${token}` } : {};
}

/**
 * Public collections, newest first. Throws when the API fails, so the page shows the error page (error.tsx)
 * rather than an empty site that says collections will appear once published.
 */
export async function getPublicCollections(): Promise<Collection[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/collections`, { next: { revalidate: 60 } });
  if (!response.ok) throw new Error(`Unable to load collections: ${response.status}`);
  return (await response.json()) as Collection[];
}

/** null when there is no such collection. Throws when the API fails. */
export async function getCollection(slug: string, token?: string): Promise<Collection | LockedCollection | null> {
  // Without a session cookie every visitor gets the same answer, so it can be cached.
  const response = await fetch(`${API_BASE_URL}/api/v1/collections/${encodeURIComponent(slug)}`, token
    ? { cache: "no-store", headers: sessionHeaders(slug, token) }
    : { next: { revalidate: 60 } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Unable to load collection ${slug}: ${response.status}`);
  return (await response.json()) as Collection | LockedCollection;
}

/** The collection's photos in display order. Returns [] when access is refused or the API fails. */
export async function getPhotos(slug: string, token?: string): Promise<Photo[]> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/collections/${encodeURIComponent(slug)}/photos`, {
      cache: "no-store",
      headers: sessionHeaders(slug, token),
    });
    if (!response.ok) return [];
    return (await response.json()) as Photo[];
  } catch {
    return [];
  }
}

export { API_BASE_URL };
