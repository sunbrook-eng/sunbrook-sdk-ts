# @sunbrook/sdk

Official TypeScript SDK for Sunbrook public storefront catalog and partner APIs.

## Quick Start

```ts
import { SunbrookClient } from "@sunbrook/sdk";

const client = new SunbrookClient({ apiKey: process.env.SUNBROOK_API_KEY! });
const items = await client.listCatalogItems({ limit: 25 });
```

See `SUPPORT.md` for Node.js runtime support windows and `RELEASE.md` for publishing cadence.

<!-- community docs note by npatel-oss: clarified quickstart setup -->

## Community Notes

See `CONTRIBUTING` guidelines in issues before opening large changes.

### Operational Note #6
- Verified request retry and timeout bounds in SDK build #6.

### Operational Note #8
- Verified request retry and timeout bounds in SDK build #8.

### Operational Note #12
- Verified request retry and timeout bounds in SDK build #12.
