"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createCollection, createTag, deleteCollection, deletePhoto, deleteTag, updateCollection, updatePhoto, updateTag, uploadPhoto } from "@/lib/api";
import { clearFailures, isRateLimited, recordFailure } from "@/lib/rateLimit";
import { createSession, destroySession, requireAdmin } from "@/lib/session";

function safeEqual(a: string, b: string) {
  // Hash both sides so the buffers are always the same length.
  return timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
}

async function clientIp() {
  const headerList = await headers();
  return headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || headerList.get("x-real-ip") || "unknown";
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export async function loginAction(formData: FormData) {
  const limiterKey = `login|${await clientIp()}`;
  if (isRateLimited(limiterKey)) redirect("/login?error=rate-limited");

  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const usernameOk = safeEqual(username, process.env.ADMIN_USERNAME ?? "admin");
  const passwordOk = safeEqual(password, process.env.ADMIN_PASSWORD ?? "admin");
  if (!usernameOk || !passwordOk) {
    recordFailure(limiterKey);
    redirect("/login?error=invalid");
  }
  clearFailures(limiterKey);
  await createSession();
  redirect("/");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

export async function createCollectionAction(formData: FormData) {
  await requireAdmin();
  const visibility = String(formData.get("visibility"));
  const accessPin = String(formData.get("accessPin") ?? "");
  try {
    await createCollection({
      slug: String(formData.get("slug")).trim(),
      title: String(formData.get("title")).trim(),
      description: String(formData.get("description")).trim() || undefined,
      visibility,
      accessPin: accessPin || undefined,
      homepage: formData.get("homepage") === "on",
    });
  } catch {
    redirect("/?error=collection");
  }
  redirect("/");
}

export async function updateCollectionAction(collectionId: string, slug: string, formData: FormData) {
  await requireAdmin();
  try {
    await updateCollection(collectionId, {
      slug,
      title: String(formData.get("title") ?? "").trim(),
      description: String(formData.get("description") ?? "").trim() || undefined,
      visibility: String(formData.get("visibility") ?? "PRIVATE"),
      accessPin: String(formData.get("accessPin") ?? "").trim() || undefined,
      homepage: formData.get("homepage") === "on",
    });
  } catch {
    redirect("/collections?error=collection");
  }
  redirect("/collections");
}

export async function deleteCollectionAction(collectionId: string) {
  await requireAdmin();
  try {
    await deleteCollection(collectionId);
  } catch (error) {
    redirect(`/collections?error=${encodeURIComponent(errorMessage(error, "The collection could not be deleted."))}`);
  }
  redirect("/collections");
}

export async function uploadPhotoAction(collectionId: string, formData: FormData) {
  await requireAdmin();
  if (collectionId === "selected") collectionId = String(formData.get("collectionId") ?? "");
  if (!collectionId) redirect("/?tab=photos&error=upload");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) redirect("/?tab=photos&error=upload");
  try {
    await uploadPhoto(collectionId, file);
  } catch (error) {
    redirect(`/?tab=photos&error=${encodeURIComponent(errorMessage(error, "The image could not be uploaded."))}`);
  }
  redirect("/");
}

export async function updatePhotoAction(photoId: string, formData: FormData) {
  await requireAdmin();
  try {
    await updatePhoto(photoId, {
      collectionId: String(formData.get("collectionId") ?? ""),
      title: String(formData.get("title") ?? ""),
      description: String(formData.get("description") ?? ""),
      tagIds: formData.getAll("tagIds").map(String),
    });
  } catch {
    redirect("/photos?error=metadata");
  }
  redirect("/photos");
}

export async function deletePhotoAction(photoId: string) {
  await requireAdmin();
  try {
    await deletePhoto(photoId);
  } catch (error) {
    redirect(`/photos?error=${encodeURIComponent(errorMessage(error, "The photo could not be deleted."))}`);
  }
  redirect("/photos");
}

export async function createTagAction(formData: FormData) {
  await requireAdmin();
  try {
    await createTag(String(formData.get("label") ?? "").trim());
  } catch (error) {
    if (error instanceof Error && error.message === "conflict") {
      redirect("/tags?creating=1&error=conflict");
    }
    redirect("/tags?error=create");
  }
  redirect("/tags");
}

export async function updateTagAction(formData: FormData) {
  await requireAdmin();
  try {
    await updateTag(String(formData.get("id") ?? ""), String(formData.get("label") ?? "").trim());
  } catch {
    redirect("/tags?error=update");
  }
  redirect("/tags");
}

export async function deleteTagAction(formData: FormData) {
  await requireAdmin();
  try {
    await deleteTag(String(formData.get("id") ?? ""));
  } catch {
    redirect("/tags?error=delete");
  }
  redirect("/tags");
}
