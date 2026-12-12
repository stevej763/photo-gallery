import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { currentAccount } from "@/lib/account";
import type { AdminAccount } from "@/lib/api";
import { requiredSetting } from "@/lib/env";
import { createToken, SESSION_HOURS, verifyToken } from "@/lib/sessionToken";

const sessionCookie = "frame-admin-session";

/** Where a password change must happen before anything else (while the admin still has ADMIN_PASSWORD). */
export const CHANGE_PASSWORD_PATH = "/account/password";

function keys(account: AdminAccount) {
  return {
    secret: requiredSetting("ADMIN_SESSION_SECRET"),
    username: requiredSetting("ADMIN_USERNAME"),
    password: requiredSetting("ADMIN_PASSWORD"),
    passwordVersion: account.passwordChangedAt ?? "initial",
  };
}

/**
 * signed-out: no valid, unexpired session cookie signed with the current credentials (see sessionToken.ts).
 * must-change-password: signed in with the first password (ADMIN_PASSWORD), which must be replaced first.
 */
export type SessionState = "signed-out" | "must-change-password" | "admin";

export async function sessionState(): Promise<SessionState> {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return "signed-out";
  const account = await currentAccount();
  if (!verifyToken(token, keys(account))) return "signed-out";
  return account.passwordChangedAt ? "admin" : "must-change-password";
}

/** Signed in, with a password of the admin's own. */
export async function isAuthenticated() {
  return (await sessionState()) === "admin";
}

/**
 * Call at the top of every page, and of every server action that needs an admin: actions are public POST
 * endpoints. Sends a visitor to sign in, and an admin who still has the first password to change it.
 */
export async function requireAdmin() {
  const state = await sessionState();
  if (state === "signed-out") redirect("/login");
  if (state === "must-change-password") redirect(CHANGE_PASSWORD_PATH);
}

/** Only for changing the password: any signed-in admin, including one who must change it. */
export async function requireSignedIn() {
  if ((await sessionState()) === "signed-out") redirect("/login");
}

/**
 * The same check as requireAdmin(), for route handlers: returns a response to send back when there is no
 * valid session (401) or the password must be changed first (403), or null when the admin may go on.
 */
export async function unauthorizedUnlessAdmin(): Promise<Response | null> {
  const state = await sessionState();
  if (state === "signed-out") return new Response("Unauthorized", { status: 401 });
  if (state === "must-change-password") return new Response("Change the admin password first.", { status: 403 });
  return null;
}

/** Signs this browser in. Changing the password changes the keys, so call it again after a change. */
export async function createSession(account: AdminAccount) {
  (await cookies()).set(sessionCookie, createToken(keys(account)), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_HOURS * 60 * 60,
  });
}

export async function destroySession() {
  (await cookies()).delete(sessionCookie);
}
