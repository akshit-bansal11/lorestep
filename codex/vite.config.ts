import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  // `@/x` is root-relative, so no Node path module (and no @types/node) is needed.
  resolve: { alias: [{ find: /^@\//, replacement: "/src/" }] },
  build: { target: "chrome120" },
  // An inline config stops Vite walking up to the site's Tailwind postcss.config.mjs.
  css: { postcss: {} },
  // Tests cover pure functions only; mocks and retries are reset by config (TEST-09, TEST-13).
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
    unstubGlobals: true,
    retry: 0,
    // Vitest swaps unprocessed CSS for an empty string, `?raw` included; tokens.test.ts reads the real file.
    css: { include: [/tokens\.css/] },
  },
});
