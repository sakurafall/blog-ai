# blog-ai

This pnpm workspace contains the Next.js application in `apps/web` (`@blog-ai/web`) and the independent NestJS API in `apps/api` (`@blog-ai/api`). The web application continues to own the existing business logic and database access during the transition.

## Requirements and installation

Use Node.js 22 or newer and the pnpm version declared in `package.json`. Install dependencies with `pnpm install`. Existing environment files and database configuration remain at the repository root; the API health endpoint does not require a database.

## Development

Run these commands in separate terminals from the repository root:

```bash
pnpm dev:web   # Next.js: http://localhost:3000
pnpm dev:api   # NestJS: http://localhost:3001/api/health
```

The API uses native ESM and the Nest CLI's TypeScript watch compiler. It uses `PORT` when set, and defaults to 3001. Its health response is `{"status":"ok"}`. The existing `pnpm dev`, `pnpm build`, and `pnpm start` commands still target Next.js.

The API reads `PORT` (integer 1–65535) and `NODE_ENV` (`development`, `test`, or `production`) from the process environment and validates them before listening. It does not load an environment file automatically. Invalid configuration stops startup without printing values. Bind `ZodValidationPipe` to a route parameter with its specific schema, for example `@Body(new ZodValidationPipe(schema))`; there is no implicit global schema discovery. HTTP errors use a `{ code, message }` envelope; unexpected errors are logged without request data or exception details.

The API also requires `API_JWT_SECRET` at startup: a dedicated, randomly generated 32-byte key encoded as unpadded base64url. Generate one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` and supply it securely to the API process; do not reuse the NextAuth secret. Never commit the generated value. The API issues HS256 tokens with issuer and audience `blog-ai-api`, a 15-minute lifetime, and only a user ID and role as identity claims. `AuthGuard` is opt-in for routes and accepts an API-issued Bearer token; no login endpoint or NextAuth integration is included yet. Roles remain snapshots until token expiry, and this stage has no revocation mechanism.

`GET /api/health` is a database-independent liveness check, not a readiness guarantee. DatabaseModule creates a lazy Prisma client through a DI token and closes it on application shutdown. It does not connect during startup. No readiness endpoint is included.

The API uses TypeScript 7 for `typecheck` and production builds. Nest CLI uses the TypeScript 6 compatibility API for its watch compiler because TypeScript 7 does not provide the legacy compiler API. Keep both dependencies when updating the toolchain.

## Build and checks

```bash
pnpm build:web
pnpm build:api
pnpm start:web
pnpm start:api
pnpm lint
pnpm typecheck:web
pnpm typecheck:api
pnpm --filter @blog-ai/api test # builds and runs database-free unit and HTTP tests
```

The applications can be built and started separately. Existing database-related scripts and integration tests remain available, but are not required for the API health endpoint. A Next.js production build may execute existing page data loading and therefore may require database access; do not run it in an environment where database access is prohibited.

## Workspace layout and database infrastructure

```text
apps/web/            Next.js application
apps/api/            NestJS API: config/, database/, common/ and modules/health/
packages/database/   private runtime package, contract and emitted artifacts
prisma.config.ts     repository-root Prisma CLI configuration
migrations/          single authoritative migration history
scripts/             existing database scripts (run from repository root)
vitest*.config.ts    repository-root test configuration
docs/prisma-8.md     Prisma technical reference
```

The contract and its generated artifacts live together in the database package. The root Prisma configuration points to that contract; the existing migration history and CLI configuration remain at the root to preserve the established CLI working directory and migration discovery. Run existing CLI commands and scripts from the repository root. The Web alias `@/prisma/*` points to the package; `@/*` otherwise points to Web source. The runtime factory creates a separate lazy client for the API; Web and scripts retain their existing dotenv-loaded singleton. Prisma 8 connects only when a query or explicit connection requires it, and the API closes its client on shutdown. The API does not load root environment files automatically: provide `DATABASE_URL` through its process environment when database operations are introduced. Health remains database independent.

Web commands continue to load root Next.js `.env*` files with process environment taking priority. Integration tests continue to read only root `.env.test`; they require database access and are separate from offline unit tests. Deployment needs the workspace package and repository root in the build context.
