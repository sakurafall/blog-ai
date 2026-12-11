# blog-ai

This pnpm workspace contains the Next.js application in `apps/web` (`@blog-ai/web`) and the independent NestJS API in `apps/api` (`@blog-ai/api`). The web application continues to own the existing business logic and database access during the transition.

## Requirements and installation

Use Node.js 22 or newer and the pnpm version declared in `package.json`. Install dependencies with `pnpm install`. Existing environment files and database configuration remain at the repository root; the API health endpoint does not require a database or environment file.

## Development

Run these commands in separate terminals from the repository root:

```bash
pnpm dev:web   # Next.js: http://localhost:3000
pnpm dev:api   # NestJS: http://localhost:3001/api/health
```

The API uses native ESM and the Nest CLI's TypeScript watch compiler. It uses `PORT` when set, and defaults to 3001. Its health response is `{"status":"ok"}`. The existing `pnpm dev`, `pnpm build`, and `pnpm start` commands still target Next.js.

The API reads `PORT` (integer 1–65535) and `NODE_ENV` (`development`, `test`, or `production`) from the process environment and validates them before listening. It does not load an environment file automatically. Invalid configuration stops startup without printing values. Bind `ZodValidationPipe` to a route parameter with its specific schema, for example `@Body(new ZodValidationPipe(schema))`; there is no implicit global schema discovery. HTTP errors use a `{ code, message }` envelope; unexpected errors are logged without request data or exception details.

`GET /api/health` is a database-independent liveness check, not a readiness guarantee. When database access is implemented later, a real DatabaseModule can own its connection lifecycle and expose a separate readiness check that tests required dependencies; liveness should stay independent. No database module or readiness endpoint is included yet.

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

## Workspace layout and database transition

```text
apps/web/            Next.js application, assets and app configuration
apps/api/            NestJS API
src/prisma/          existing database runtime, contract and emitted artifacts
prisma.config.ts     repository-root Prisma configuration
migrations/          single authoritative migration history
scripts/             existing database scripts (run from repository root)
vitest*.config.ts    repository-root test configuration
```

The root `src/prisma` is a temporary shared database boundary. Web's `@/prisma/*` alias points there; `@/*` otherwise points to `apps/web/src`. The contract source, emitted files, migrations, Prisma configuration and scripts remain together in their existing locations. Run `pnpm contract:emit` and the existing scripts from the repository root so their paths and working directory are unchanged. No migration history is duplicated. M03 should explicitly decide database ownership and the API integration before moving these assets; this layout does not implement M03.

Web commands load the existing repository-root Next.js `.env*` files using Next's environment loader before starting Next. Process environment variables retain priority. Keep secrets in the existing ignored root files; `apps/web/.env*` is not the configured source. The root integration-test configuration continues to read only root `.env.test` and must be run from the root. The API does not automatically load these files. Deployment should provide environment variables to the web process and use the repository root as the checkout/build context so `src/prisma` is available; select `apps/web` as the Next application directory. No deployment configuration was present to modify.
