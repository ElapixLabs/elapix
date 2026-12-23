import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@elapix/shared": resolve(import.meta.dirname, "packages/shared/src/index.ts"),
      "@elapix/solana-proof": resolve(import.meta.dirname, "packages/solana-proof/src/index.ts"),
      "@elapix/policy-evaluator": resolve(import.meta.dirname, "packages/policy-evaluator/src/index.ts"),
      "@elapix/agent-runner": resolve(import.meta.dirname, "packages/agent-runner/src/index.ts"),
      "@elapix/api": resolve(import.meta.dirname, "apps/api/src/index.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    testTimeout: 20000,
  },
});
