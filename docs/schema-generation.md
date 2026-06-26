# Schema Generation

We use `openapi-zod-client` to generate our base schemas.

## Steps
1. Download latest `openapi.json` from gateway repo
2. Run `pnpm run generate:schemas`
3. Manually verify the edge cases in `src/schemas/custom.ts`

TODO: add instructions for partner extensions
