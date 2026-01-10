import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["e2e/**/*.test.ts"],
    testTimeout: 120000, // 2 minutes per test for E2E
    hookTimeout: 60000, // 1 minute for setup/teardown hooks
    retry: 1, // Retry failed tests once
    sequence: {
      concurrent: false, // Run tests sequentially to avoid browser conflicts
    },
    reporters: ["verbose"],
    env: {
      HEADLESS: "true",
    },
  },
});
