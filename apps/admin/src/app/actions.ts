"use server";

import { redirect } from "next/navigation";
import { createCollection, createTag, deleteTag, updateCollection, updatePhoto, updateTag, uploadPhoto } from "@/lib/api";
import { createSession, destroySession } from "@/lib/session";

export async function loginAction(formData: FormData) {
  const username = formData.get("username");
  const password = formData.get("password");
  if (username !== (process.env.ADMIN_USERNAME ?? "admin") || password !== (process.env.ADMIN_PASSWORD ?? "admin")) {
    redirect("/login?error=invalid");
  }
  await createSession();
  redirect("/");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

export async function createCollectionAction(formData: FormData) {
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

export async function uploadPhotoAction(collectionId: string, formData: FormData) {
  if (collectionId === "selected") collectionId = String(formData.get("collectionId") ?? "");
  if (!collectionId) redirect("/?tab=photos&error=upload");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) redirect("/?tab=photos&error=upload");
  try {
    await uploadPhoto(collectionId, file);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The image could not be uploaded.";
    redirect(`/?tab=photos&error=${encodeURIComponent(message)}`);
  }
  redirect("/");
}

export async function updatePhotoAction(photoId: string, formData: FormData) {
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

export async function createTagAction(formData: FormData) {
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
  try {
    await updateTag(String(formData.get("id") ?? ""), String(formData.get("label") ?? "").trim());
  } catch {
    redirect("/tags?error=update");
  }
  redirect("/tags");
}

export async function deleteTagAction(formData: FormData) {
  try {
    await deleteTag(String(formData.get("id") ?? ""));
  } catch {
    redirect("/tags?error=delete");
  }
  redirect("/tags");
}