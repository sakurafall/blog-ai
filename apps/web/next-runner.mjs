import nextEnv from "@next/env";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

// Keep the repository-root Next.js environment files as the existing source.
const root = fileURLToPath(new URL("../..", import.meta.url));
const command = process.argv[2];
const { parsedEnv } = nextEnv.loadEnvConfig(root, command === "dev");
// Next.js resets process.env to its initial snapshot while starting its server.
// Preserve the root file values in that snapshot as well as process.env.
nextEnv.updateInitialEnv(parsedEnv ?? {});
createRequire(import.meta.url)("next/dist/bin/next");
