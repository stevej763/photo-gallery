import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clearFailures, isRateLimited, recordFailure, WINDOW_MS } from "./rateLimit.ts";

describe("rate limiter", () => {
  it("limits after max failures within the window, and forgets them after it", () => {
    const key = "test|window";
    const start = 1_000_000;
    for (let i = 0; i < 5; i++) recordFailure(key, start + i);
    assert.equal(isRateLimited(key, 5, start + 10), true);
    assert.equal(isRateLimited(key, 6, start + 10), false);
    assert.equal(isRateLimited(key, 5, start + 4 + WINDOW_MS), false);
  });

  it("clears one key without touching another", () => {
    recordFailure("test|a", 0);
    recordFailure("test|b", 0);
    clearFailures("test|a");
    assert.equal(isRateLimited("test|a", 1, 1), false);
    assert.equal(isRateLimited("test|b", 1, 1), true);
  });
});
