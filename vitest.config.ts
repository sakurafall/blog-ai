import { configDefaults, defineConfig } from "vitest/config";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@/prisma": fileURLToPath(new URL("./packages/database", import.meta.url)),
      "@": fileURLToPath(new URL("./apps/web/src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["apps/web/src/**/*.test.{ts,tsx}"],
    exclude: [...configDefaults.exclude, "**/*.integration.test.ts"],
  },
});
