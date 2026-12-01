import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    // The app imports through the `@/*` alias declared in tsconfig.json; tests
    // have to resolve it too, otherwise any module that itself uses `@/` fails
    // to load under vitest.
    alias: {
      "@": rootDir,
    },
  },
  test: {
    environment: "jsdom",
    include: ["**/__tests__/**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**", "out/**"],
  },
});
