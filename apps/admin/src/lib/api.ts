export type Collection = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  visibility: "PUBLIC" | "UNLISTED" | "PRIVATE";
  passwordProtected: boolean;
  photoCount: number;
  homepage: boolean;
  createdAt: string;
};

export type AdminPhoto = {
  id: string;
  collectionId: string;
  collectionTitle: string;
  collectionSlug: string;
  title: string | null;
  description: string | null;
  width: number;
  height: number;
  tags: Tag[];
};

export type Tag = {
  id: string;
  slug: string;
  label: string;
  createdAt: string;
};

export type TagWithCount = Tag & { photoCount: number };

function adminHeaders() {
  const username = process.env.ADMIN_USERNAME ?? "admin";
  const password = process.env.ADMIN_PASSWORD ?? "admin";
  return { Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}` };
}

function apiUrl(path: string) {
  return `${process.env.API_INTERNAL_BASE_URL ?? "http://localhost:8081"}${path}`;
}

export async function getCollections() {
  const response = await fetch(apiUrl("/api/v1/admin/collections"), { headers: adminHeaders(), cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load collections.");
  return response.json() as Promise<Collection[]>;
}

export async function getPhotos() {
  const response = await fetch(apiUrl("/api/v1/admin/photos"), { headers: adminHeaders(), cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load photos.");
  return response.json() as Promise<AdminPhoto[]>;
}


export async function updatePhoto(id: string, input: { collectionId: string; title: string; description: string; tagIds: string[] }) {
  const response = await fetch(apiUrl(`/api/v1/admin/photos/${id}`), {
    method: "PUT",
    headers: { ...adminHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error("Unable to update photo metadata.");
}

export async function listAdminTags(): Promise<TagWithCount[]> {
  const response = await fetch(apiUrl("/api/v1/admin/tags"), { headers: adminHeaders(), cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load tags.");
  return response.json() as Promise<TagWithCount[]>;
}

export async function createTag(label: string): Promise<Tag> {
  const response = await fetch(apiUrl("/api/v1/admin/tags"), {
    method: "POST",
    headers: { ...adminHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({ label }),
  });
  if (response.status === 409) throw new Error("conflict");
  if (!response.ok) throw new Error("Unable to create tag.");
  return response.json() as Promise<Tag>;
}

export async function updateTag(id: string, label: string): Promise<Tag> {
  const response = await fetch(apiUrl(`/api/v1/admin/tags/${id}`), {
    method: "PUT",
    headers: { ...adminHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({ label }),
  });
  if (!response.ok) throw new Error("Unable to update tag.");
  return response.json() as Promise<Tag>;
}

export async function deleteTag(id: string): Promise<void> {
  const response = await fetch(apiUrl(`/api/v1/admin/tags/${id}`), {
    method: "DELETE",
    headers: adminHeaders(),
  });
  if (!response.ok) throw new Error("Unable to delete tag.");
}

export async function createCollection(input: { slug: string; title: string; description?: string; visibility: string; accessPin?: string; homepage?: boolean }) {
  const response = await fetch(apiUrl("/api/v1/admin/collections"), {
    method: "POST",
    headers: { ...adminHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error("Unable to create collection. Check the slug and PIN.");
}

export async function updateCollection(id: string, input: { slug: string; title: string; description?: string; visibility: string; accessPin?: string; homepage?: boolean }) {
  const response = await fetch(apiUrl(`/api/v1/admin/collections/${id}`), {
    method: "PUT",
    headers: { ...adminHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error("Unable to update collection.");
}

async function apiErrorMessage(response: Response, fallback: string) {
  const body = await response.json().catch(() => null) as { message?: string } | null;
  return body?.message ?? fallback;
}

export async function deleteCollection(id: string): Promise<void> {
  const response = await fetch(apiUrl(`/api/v1/admin/collections/${id}`), { method: "DELETE", headers: adminHeaders() });
  if (!response.ok) throw new Error(await apiErrorMessage(response, "Unable to delete collection."));
}

export async function deletePhoto(id: string): Promise<void> {
  const response = await fetch(apiUrl(`/api/v1/admin/photos/${id}`), { method: "DELETE", headers: adminHeaders() });
  if (!response.ok) throw new Error(await apiErrorMessage(response, "Unable to delete photo."));
}

export async function uploadPhoto(collectionId: string, file: File) {
  const formData = new FormData();
  formData.set("file", file);
  const response = await fetch(apiUrl(`/api/v1/admin/collections/${collectionId}/photos`), {
    method: "POST",
    headers: adminHeaders(),
    body: formData,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string } | null;
    throw new Error(body?.message ?? "Unable to upload the image.");
  }
}