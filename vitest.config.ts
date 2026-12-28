import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "domain",
          include: ["games/**/*.test.ts", "generator/**/*.test.ts"],
          environment: "node",
        },
      },
    ],
    passWithNoTests: true,
  },
});
