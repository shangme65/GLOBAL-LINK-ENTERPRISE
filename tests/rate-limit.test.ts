import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkRateLimit, clearRateLimits } from "../src/lib/rate-limit";

describe("rate limiting", () => {
  it("allows requests up to the limit", () => {
    clearRateLimits();
    const now = 1_000;

    assert.equal(checkRateLimit("test", 2, 60_000, now).allowed, true);
    assert.equal(checkRateLimit("test", 2, 60_000, now).allowed, true);
  });

  it("blocks requests after the limit", () => {
    clearRateLimits();
    const now = 1_000;

    checkRateLimit("test", 2, 60_000, now);
    checkRateLimit("test", 2, 60_000, now);

    const blocked = checkRateLimit("test", 2, 60_000, now);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
  });

  it("opens a bucket after the window expires", () => {
    clearRateLimits();

    checkRateLimit("test", 1, 60_000, 1_000);
    assert.equal(checkRateLimit("test", 1, 60_000, 1_000).allowed, false);

    const reset = checkRateLimit("test", 1, 60_000, 61_001);
    assert.equal(reset.allowed, true);
  });
});
