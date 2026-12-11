# @sunbrook/sdk

Official TypeScript SDK for Sunbrook public storefront catalog and partner APIs.

## Quick Start

```ts
import { SunbrookClient } from "@sunbrook/sdk";

const client = new SunbrookClient({ apiKey: process.env.SUNBROOK_API_KEY! });
const items = await client.listCatalogItems({ limit: 25 });
```

## Retries and Timeouts

Every request has a timeout and a retry policy. The defaults are:

| Option | Default | Meaning |
| --- | --- | --- |
| `timeoutMs` | `8000` | Abort a single attempt after this many milliseconds. |
| `retry.maxAttempts` | `3` | Total attempts, including the first one. |
| `retry.baseDelayMs` | `200` | Delay before the second attempt; doubles each retry. |
| `retry.maxDelayMs` | `4000` | Upper bound for any single backoff delay. |

```ts
const client = new SunbrookClient({
  apiKey: process.env.SUNBROOK_API_KEY!,
  timeoutMs: 5000,
  retry: { maxAttempts: 5, baseDelayMs: 250, maxDelayMs: 2000 },
});
```

Only HTTP 5xx responses are retried. A 4xx response (for example 401 for a bad
API key or 429 when you exceed your partner rate limit) fails immediately with
`Sunbrook API error <status>`; handle 429 in your own code and back off before
calling again. A timed-out attempt throws a `TimeoutError` and is not retried.

Use `computeBackoffMs(attempt, policy)` to preview the delay schedule.

See `SUPPORT.md` for Node.js runtime support windows and `RELEASE.md` for publishing cadence.

<!-- community docs note by npatel-oss: clarified quickstart setup -->

## Community Notes

See `CONTRIBUTING` guidelines in issues before opening large changes.

### Operational Note #6
- Verified request retry and timeout bounds in SDK build #6.

### Operational Note #8
- Verified request retry and timeout bounds in SDK build #8.
