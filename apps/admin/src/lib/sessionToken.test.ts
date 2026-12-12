import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createToken, SESSION_HOURS, verifyToken } from "./sessionToken.ts";

const keys = { secret: "secret", username: "admin", password: "hunter2", passwordVersion: "initial" };
const now = Date.UTC(2026, 11, 13, 12);
const hour = 60 * 60 * 1000;

describe("session tokens", () => {
  it("accepts a fresh token signed with the same keys", () => {
    assert.equal(verifyToken(createToken(keys, now), keys, now + hour), true);
  });

  it("rejects a token after 12 hours, whatever the browser kept", () => {
    const token = createToken(keys, now);
    assert.equal(verifyToken(token, keys, now + SESSION_HOURS * hour - 1), true);
    assert.equal(verifyToken(token, keys, now + SESSION_HOURS * hour), false);
  });

  it("rejects every session once the password or the secret changes", () => {
    const token = createToken(keys, now);
    assert.equal(verifyToken(token, { ...keys, password: "new password" }, now), false);
    assert.equal(verifyToken(token, { ...keys, username: "someone" }, now), false);
    assert.equal(verifyToken(token, { ...keys, secret: "rotated" }, now), false);
  });

  it("rejects every session once the admin changes their own password", () => {
    const token = createToken(keys, now);
    assert.equal(verifyToken(token, { ...keys, passwordVersion: "2026-12-12T10:00:00Z" }, now), false);
  });

  it("rejects a token whose expiry was edited", () => {
    const [, signature] = createToken(keys, now).split(".");
    const later = Buffer.from(JSON.stringify({ exp: now + 1000 * hour })).toString("base64url");
    assert.equal(verifyToken(`${later}.${signature}`, keys, now), false);
  });

  it("rejects missing and malformed tokens, including the old \"admin\" cookie", () => {
    for (const token of [undefined, "", "abc", "a.b.c", `${Buffer.from("admin").toString("base64url")}.xyz`]) {
      assert.equal(verifyToken(token, keys, now), false, String(token));
    }
  });
});
