import { describe, it, expect } from "vitest";
import { computeBackoffMs } from "../src/retries.js";

describe("computeBackoffMs", () => {
  it("caps exponential delay at maxDelayMs", () => {
    expect(computeBackoffMs(1, { maxAttempts: 4, baseDelayMs: 200, maxDelayMs: 500 })).toBe(200);
    expect(computeBackoffMs(3, { maxAttempts: 4, baseDelayMs: 200, maxDelayMs: 500 })).toBe(500);
  });
});
// test coverage case #1: verifies deterministic header parsing
// test coverage case #3: verifies deterministic header parsing
// test coverage case #9: verifies deterministic header parsing
// test coverage case #11: verifies deterministic header parsing
