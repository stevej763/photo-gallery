// Server-side client for the API's admin endpoints (HTTP Basic with the admin credentials). Only import it
// from server components, server actions and route handlers, after checking the admin session.

import { requiredSetting } from "@/lib/env";

export type Visibility = "PUBLIC" | "UNLISTED" | "PRIVATE";

export type CoverPhoto = { id: string; width: number; height: number; dominantColor: string | null };

export type Collection = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  visibility: Visibility;
  passwordProtected: boolean;
  photoCount: number;
  homepage: boolean;
  allowDownloads: boolean;
  /** The chosen cover, or else the first photo; null when there are no photos. */
  cover: CoverPhoto | null;
  createdAt: string;
};

/** A photo in the collection editor. width/height are the display image's; original* describe the upload. */
export type Photo = {
  id: string;
  caption: string | null;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  originalFilename: string | null;
  dominantColor: string | null;
  sortOrder: number;
  createdAt: string;
};

export type CollectionInput = {
  title: string;
  description?: string | null;
  visibility: Visibility;
  accessPin?: string;
  homepage?: boolean;
  allowDownloads?: boolean;
};

/** An error the API explained: its message is safe to show to the admin. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function adminHeaders(): Record<string, string> {
  const username = requiredSetting("ADMIN_USERNAME");
  const password = requiredSetting("ADMIN_PASSWORD");
  return { Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}` };
}

export function apiUrl(path: string) {
  return `${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}${path}`;
}

async function request(path: string, init: RequestInit & { json?: unknown } = {}, fallback = "The request failed.") {
  const { json, ...rest } = init;
  const response = await fetch(apiUrl(path), {
    cache: "no-store",
    ...rest,
    headers: { ...adminHeaders(), ...(json === undefined ? {} : { "Content-Type": "application/json" }), ...rest.headers },
    body: json === undefined ? rest.body : JSON.stringify(json),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(body?.message ?? fallback, response.status);
  }
  return response;
}

export async function getCollections(): Promise<Collection[]> {
  return (await request("/api/v1/admin/collections", {}, "Unable to load collections.")).json();
}

/** null when there is no such collection. */
export async function getCollection(id: string): Promise<Collection | null> {
  try {
    return await (await request(`/api/v1/admin/collections/${encodeURIComponent(id)}`)).json();
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}

export async function getCollectionPhotos(id: string): Promise<Photo[]> {
  return (await request(`/api/v1/admin/collections/${encodeURIComponent(id)}/photos`, {}, "Unable to load photos.")).json();
}

export async function createCollection(input: CollectionInput): Promise<Collection> {
  return (await request("/api/v1/admin/collections", { method: "POST", json: input }, "Unable to create the collection.")).json();
}

export async function updateCollection(id: string, input: CollectionInput): Promise<Collection> {
  return (await request(`/api/v1/admin/collections/${encodeURIComponent(id)}`, { method: "PUT", json: input }, "Unable to save the collection.")).json();
}

export async function deleteCollection(id: string): Promise<void> {
  await request(`/api/v1/admin/collections/${encodeURIComponent(id)}`, { method: "DELETE" }, "Unable to delete the collection.");
}

export async function setCover(collectionId: string, photoId: string | null): Promise<void> {
  await request(`/api/v1/admin/collections/${encodeURIComponent(collectionId)}/cover`, { method: "PUT", json: { photoId } }, "Unable to set the cover.");
}

export async function reorderPhotos(collectionId: string, photoIds: string[]): Promise<void> {
  await request(`/api/v1/admin/collections/${encodeURIComponent(collectionId)}/photos/order`, { method: "PUT", json: { photoIds } }, "Unable to save the order.");
}

export async function movePhotos(photoIds: string[], collectionId: string): Promise<void> {
  await request("/api/v1/admin/photos/move", { method: "POST", json: { photoIds, collectionId } }, "Unable to move the photos.");
}

export async function updateCaption(photoId: string, caption: string): Promise<void> {
  await request(`/api/v1/admin/photos/${encodeURIComponent(photoId)}/caption`, { method: "PUT", json: { caption } }, "Unable to save the caption.");
}

export async function deletePhoto(id: string): Promise<void> {
  await request(`/api/v1/admin/photos/${encodeURIComponent(id)}`, { method: "DELETE" }, "Unable to delete the photo.");
}

// ---- The admin's sign-in password (see AdminAccountService in the API)

/** passwordChangedAt is null while the admin still has the first password, ADMIN_PASSWORD, and must change it. */
export type AdminAccount = { passwordChangedAt: string | null };

export async function getAccount(): Promise<AdminAccount> {
  return (await request("/api/v1/admin/account", {}, "Unable to load the admin account.")).json();
}

/** The account when the username and password are right, null when they are not. */
export async function signIn(username: string, password: string): Promise<AdminAccount | null> {
  try {
    return await (await request("/api/v1/admin/account/sign-in", { method: "POST", json: { username, password } })).json();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

/** Throws an ApiError with status 401 when currentPassword is wrong, 400 when the new one is refused. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<AdminAccount> {
  return (await request("/api/v1/admin/account/password", { method: "PUT", json: { currentPassword, newPassword } }, "Unable to change the password.")).json();
}
