"use server";

// Server actions are public POST endpoints: every action that changes anything calls requireAdmin() first,
// because the page-level session check does not protect them.

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  ApiError,
  changePassword,
  createCollection,
  deleteCollection,
  deletePhoto,
  movePhotos,
  reorderPhotos,
  setCover,
  signIn,
  updateCaption,
  updateCollection,
  type Visibility,
} from "@/lib/api";
import { rememberAccount } from "@/lib/account";
import { clientIpFrom } from "@/lib/clientIp";
import { clearFailures, isRateLimited, recordFailure } from "@/lib/rateLimit";
import { createSession, destroySession, requireAdmin, requireSignedIn, sessionState } from "@/lib/session";

/** What an action reports back to the form or button that ran it. */
export type ActionResult = { error?: string; saved?: number };

const VISIBILITIES: Visibility[] = ["PUBLIC", "UNLISTED", "PRIVATE"];
const MIN_PIN_LENGTH = 4;

async function clientIp() {
  const headerList = await headers();
  return clientIpFrom(headerList.get("x-forwarded-for"), headerList.get("x-real-ip"));
}

/** The API's own message when it gave one (they are written for people), otherwise the fallback. */
function failure(error: unknown, fallback: string): ActionResult {
  if (error instanceof ApiError) return { error: error.message };
  console.error(fallback, error);
  return { error: fallback };
}

function text(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function visibility(formData: FormData): Visibility | null {
  const value = text(formData, "visibility") as Visibility;
  return VISIBILITIES.includes(value) ? value : null;
}

function ids(values: unknown): string[] {
  return Array.isArray(values) ? values.filter((value): value is string => typeof value === "string") : [];
}

function refresh(collectionId?: string) {
  revalidatePath("/collections");
  if (collectionId) revalidatePath(`/collections/${collectionId}`);
}

// ---- Session

/** Failed sign-ins: 5 per IP, and 50 across all IPs (the backstop if addresses are faked), per 15 minutes. */
const MAX_LOGIN_FAILURES_PER_IP = 5;
const MAX_LOGIN_FAILURES = 50;
const ALL_LOGINS = "login|*";

export async function loginAction(formData: FormData) {
  const limiterKey = `login|${await clientIp()}`;
  if (isRateLimited(limiterKey, MAX_LOGIN_FAILURES_PER_IP) || isRateLimited(ALL_LOGINS, MAX_LOGIN_FAILURES)) {
    redirect("/login?error=rate-limited");
  }

  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  let account;
  try {
    account = await signIn(username, password);
  } catch (error) {
    console.error("Unable to check the admin sign-in.", error);
    redirect("/login?error=unavailable");
  }
  if (!account) {
    recordFailure(limiterKey);
    recordFailure(ALL_LOGINS);
    redirect("/login?error=invalid");
  }
  // Only this IP's count: a correct sign-in doesn't wipe out failures from others.
  clearFailures(limiterKey);
  rememberAccount(account);
  await createSession(account);
  // Still the first password (ADMIN_PASSWORD): choose one before anything else.
  redirect(account.passwordChangedAt ? "/collections" : "/account/password");
}

/**
 * Changes the admin's password. That signs out every other session; this browser gets a new one. A wrong
 * current password counts against the sign-in rate limit. When the change was required, goes on to the
 * collections.
 */
export async function changePasswordAction(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSignedIn();
  const limiterKey = `login|${await clientIp()}`;
  if (isRateLimited(limiterKey, MAX_LOGIN_FAILURES_PER_IP) || isRateLimited(ALL_LOGINS, MAX_LOGIN_FAILURES)) {
    return { error: "Too many wrong passwords. Try again in 15 minutes." };
  }
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  if (newPassword !== String(formData.get("confirmPassword") ?? "")) {
    return { error: "The new password and its confirmation are different." };
  }
  const required = (await sessionState()) === "must-change-password";

  let account;
  try {
    account = await changePassword(currentPassword, newPassword);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      recordFailure(limiterKey);
      recordFailure(ALL_LOGINS);
    }
    return failure(error, "Unable to change the password.");
  }
  rememberAccount(account);
  await createSession(account);
  if (required) redirect("/collections");
  return { saved: Date.now() };
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

// ---- Collections

/** The new collection dialog. On success, opens the new collection's editor. */
export async function createCollectionAction(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const title = text(formData, "title");
  const chosen = visibility(formData);
  const accessPin = text(formData, "accessPin");
  if (!title) return { error: "Give the collection a title." };
  if (!chosen) return { error: "Choose who can see the collection." };
  if (chosen === "PRIVATE" && accessPin.length < MIN_PIN_LENGTH) return { error: `The PIN needs at least ${MIN_PIN_LENGTH} digits.` };

  let id: string;
  try {
    id = (await createCollection({ title, visibility: chosen, accessPin: chosen === "PRIVATE" ? accessPin : undefined })).id;
  } catch (error) {
    return failure(error, "The collection could not be created.");
  }
  refresh();
  redirect(`/collections/${id}`);
}

/** The editor's settings panel. A blank PIN keeps the current one. */
export async function updateCollectionAction(collectionId: string, _previous: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const title = text(formData, "title");
  const chosen = visibility(formData);
  const accessPin = text(formData, "accessPin");
  if (!title) return { error: "Give the collection a title." };
  if (!chosen) return { error: "Choose who can see the collection." };
  if (accessPin && accessPin.length < MIN_PIN_LENGTH) return { error: `The PIN needs at least ${MIN_PIN_LENGTH} digits.` };

  try {
    await updateCollection(collectionId, {
      title,
      description: text(formData, "description") || null,
      visibility: chosen,
      accessPin: chosen === "PRIVATE" && accessPin ? accessPin : undefined,
      homepage: chosen === "PUBLIC" && formData.get("homepage") === "on",
      allowDownloads: formData.get("allowDownloads") === "on",
    });
  } catch (error) {
    return failure(error, "The changes could not be saved.");
  }
  refresh(collectionId);
  return { saved: Date.now() };
}

export async function deleteCollectionAction(collectionId: string): Promise<ActionResult> {
  await requireAdmin();
  try {
    await deleteCollection(collectionId);
  } catch (error) {
    return failure(error, "The collection could not be deleted.");
  }
  refresh();
  redirect("/collections");
}

// ---- Photos

export async function setCoverAction(collectionId: string, photoId: string): Promise<ActionResult> {
  await requireAdmin();
  try {
    await setCover(collectionId, photoId);
  } catch (error) {
    return failure(error, "The cover could not be changed.");
  }
  refresh(collectionId);
  return { saved: Date.now() };
}

/** photoIds: every photo in the collection, in the new order. */
export async function reorderPhotosAction(collectionId: string, photoIds: string[]): Promise<ActionResult> {
  await requireAdmin();
  try {
    await reorderPhotos(collectionId, ids(photoIds));
  } catch (error) {
    return failure(error, "The new order could not be saved.");
  }
  refresh(collectionId);
  return { saved: Date.now() };
}

export async function updateCaptionAction(collectionId: string, photoId: string, caption: string): Promise<ActionResult> {
  await requireAdmin();
  try {
    await updateCaption(photoId, String(caption ?? ""));
  } catch (error) {
    return failure(error, "The caption could not be saved.");
  }
  refresh(collectionId);
  return { saved: Date.now() };
}

export async function movePhotosAction(fromCollectionId: string, photoIds: string[], toCollectionId: string): Promise<ActionResult> {
  await requireAdmin();
  try {
    await movePhotos(ids(photoIds), toCollectionId);
  } catch (error) {
    return failure(error, "The photos could not be moved.");
  }
  refresh(fromCollectionId);
  revalidatePath(`/collections/${toCollectionId}`);
  return { saved: Date.now() };
}

export async function deletePhotosAction(collectionId: string, photoIds: string[]): Promise<ActionResult> {
  await requireAdmin();
  const toDelete = ids(photoIds);
  let deleted = 0;
  try {
    for (const id of toDelete) {
      await deletePhoto(id);
      deleted++;
    }
  } catch (error) {
    refresh(collectionId);
    const result = failure(error, "The photos could not be deleted.");
    return deleted > 0 ? { error: `Deleted ${deleted} of ${toDelete.length}. ${result.error}` } : result;
  }
  refresh(collectionId);
  return { saved: Date.now() };
}
