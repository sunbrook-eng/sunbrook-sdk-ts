export interface RetryPolicy {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
}

export function computeBackoffMs(attempt: number, policy: RetryPolicy): number {
  const exp = policy.baseDelayMs * Math.pow(2, Math.max(0, attempt - 1));
  return Math.min(exp, policy.maxDelayMs);
}
