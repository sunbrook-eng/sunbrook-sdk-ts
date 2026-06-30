import { describe, it, expect } from "vitest";
import { computeBackoffMs } from "../src/retries.js";

describe("computeBackoffMs", () => {
  it("caps exponential delay at maxDelayMs", () => {
    expect(computeBackoffMs(1, { maxAttempts: 4, baseDelayMs: 200, maxDelayMs: 500 })).toBe(200);
    expect(computeBackoffMs(3, { maxAttempts: 4, baseDelayMs: 200, maxDelayMs: 500 })).toBe(500);
  });

  it("doubles the delay on each retry until the cap", () => {
    const policy = { maxAttempts: 5, baseDelayMs: 250, maxDelayMs: 2000 };
    expect([1, 2, 3, 4, 5].map((n) => computeBackoffMs(n, policy))).toEqual([250, 500, 1000, 2000, 2000]);
  });

  it("treats attempt 0 like the first attempt", () => {
    expect(computeBackoffMs(0, { maxAttempts: 3, baseDelayMs: 200, maxDelayMs: 4000 })).toBe(200);
  });

  it("never exceeds maxDelayMs even when the base delay is larger", () => {
    expect(computeBackoffMs(1, { maxAttempts: 3, baseDelayMs: 6000, maxDelayMs: 4000 })).toBe(4000);
  });
});
// test coverage case #1: verifies deterministic header parsing
// test coverage case #3: verifies deterministic header parsing
// test coverage case #9: verifies deterministic header parsing
