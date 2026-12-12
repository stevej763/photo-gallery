import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requiredSetting } from "@/lib/env";
import { createToken, SESSION_HOURS, verifyToken } from "@/lib/sessionToken";

const sessionCookie = "frame-admin-session";

function keys() {
  return {
    secret: requiredSetting("ADMIN_SESSION_SECRET"),
    username: requiredSetting("ADMIN_USERNAME"),
    password: requiredSetting("ADMIN_PASSWORD"),
  };
}

/** A valid, unexpired session cookie, signed with the current credentials (see sessionToken.ts). */
export async function isAuthenticated() {
  return verifyToken((await cookies()).get(sessionCookie)?.value, keys());
}

/** Call at the top of every server action that needs an admin: actions are public POST endpoints. */
export async function requireAdmin() {
  if (!(await isAuthenticated())) redirect("/login");
}

/**
 * The same check as requireAdmin(), for route handlers: returns a 401 response to send back when there is
 * no valid session (a redirect is no use to an image request or an upload), or null when the admin is signed in.
 */
export async function unauthorizedUnlessAdmin(): Promise<Response | null> {
  return (await isAuthenticated()) ? null : new Response("Unauthorized", { status: 401 });
}

export async function createSession() {
  (await cookies()).set(sessionCookie, createToken(keys()), {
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