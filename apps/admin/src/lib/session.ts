import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const sessionCookie = "frame-admin-session";

function secret() {
  return process.env.ADMIN_SESSION_SECRET ?? "change-this-development-session-secret";
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export async function isAuthenticated() {
  const value = (await cookies()).get(sessionCookie)?.value;
  if (!value) return false;
  const [payload, signature] = value.split(".");
  if (!payload || !signature) return false;
  const expected = sign(payload);
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return false;
  return Buffer.from(payload, "base64url").toString("utf8") === "admin";
}

/** Call at the top of every server action that needs an admin: actions are public POST endpoints. */
export async function requireAdmin() {
  if (!(await isAuthenticated())) redirect("/login");
}

export async function createSession() {
  const payload = Buffer.from("admin").toString("base64url");
  (await cookies()).set(sessionCookie, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function destroySession() {
  (await cookies()).delete(sessionCookie);
}