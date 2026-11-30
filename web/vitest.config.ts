import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    fileParallelism: false,
    testTimeout: 30000,
    // Set before any module loads, so tests can never touch the application database.
    env: { NEXT_PUBLIC_ESME_TEMPLATE_ADDRESS: "ab".repeat(32), DATABASE_URL: process.env.TEST_DATABASE_URL || "postgres://bazaar:bazaar@127.0.0.1:5432/bazaar_test" },
  },
});
