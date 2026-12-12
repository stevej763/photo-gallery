import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clientIpFrom } from "./clientIp.ts";

describe("clientIpFrom", () => {
  it("takes the address the reverse proxy added, not the ones the client sent", () => {
    assert.equal(clientIpFrom("1.2.3.4, 203.0.113.7", null), "203.0.113.7");
    assert.equal(clientIpFrom("203.0.113.7", null), "203.0.113.7");
    assert.equal(clientIpFrom(" 9.9.9.9 ,  203.0.113.7 , ", null), "203.0.113.7");
  });

  it("falls back to X-Real-IP, then unknown", () => {
    assert.equal(clientIpFrom(null, "198.51.100.2"), "198.51.100.2");
    assert.equal(clientIpFrom("", null), "unknown");
  });
});
