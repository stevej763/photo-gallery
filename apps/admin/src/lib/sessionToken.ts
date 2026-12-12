// The admin session cookie's value: "<payload>.<signature>". No Next imports, so node --test can run it.

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_HOURS = 12;

/**
 * The signature covers the expiry (so a copied cookie stops working after 12 hours, whatever the browser
 * does) and a fingerprint of the admin's credentials: ADMIN_USERNAME / ADMIN_PASSWORD and the version of
 * the admin's own password (when it was last changed). Changing either signs out every session.
 */
type Keys = { secret: string; username: string; password: string; passwordVersion: string };

function fingerprint({ username, password, passwordVersion }: Keys) {
  return createHash("sha256").update(`${username}\u0000${password}\u0000${passwordVersion}`).digest("base64url");
}

function sign(payload: string, keys: Keys) {
  return createHmac("sha256", keys.secret).update(`${payload}.${fingerprint(keys)}`).digest("base64url");
}

export function createToken(keys: Keys, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ exp: now + SESSION_HOURS * 60 * 60 * 1000 })).toString("base64url");
  return `${payload}.${sign(payload, keys)}`;
}

/** True when the token was signed with these keys and has not expired. */
export function verifyToken(token: string | undefined, keys: Keys, now = Date.now()) {
  if (!token) return false;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return false;
  const expected = Buffer.from(sign(payload, keys));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: unknown };
    return typeof exp === "number" && exp > now;
  } catch {
    return false;
  }
}
