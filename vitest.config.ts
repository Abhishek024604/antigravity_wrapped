import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@agy-wrapped/shared": path.resolve(__dirname, "packages/shared/src/index.ts"),
      "@agy-wrapped/core": path.resolve(__dirname, "packages/core/src/index.ts")
    }
  },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    environment: "node",
    testTimeout: 15000
  }
});
