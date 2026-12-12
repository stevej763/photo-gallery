// The visitor's IP address, for rate limiting. No Next imports, so node --test can run it.

/**
 * The last X-Forwarded-For entry: the one the reverse proxy added. Earlier entries come from the client and
 * can be anything, so a limit keyed on the first entry could be dodged by sending a new fake address each
 * time. Next sets X-Forwarded-For to the connection's address only when it is missing, so without a proxy
 * this is the direct client.
 */
export function clientIpFrom(forwardedFor: string | null, realIp: string | null) {
  const last = forwardedFor?.split(",").map((entry) => entry.trim()).filter(Boolean).at(-1);
  return last || realIp?.trim() || "unknown";
}
