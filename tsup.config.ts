import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    manager: "src/manager.tsx",
    preview: "src/preview.ts",
    preset: "src/preset.ts",
    cli: "src/cli.ts"
  },
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  clean: true,
  splitting: false,
  target: "node20",
  external: [
    "playwright",
    "playwright-core",
    "jiti",
    "react",
    "react/jsx-runtime",
    "react-dom",
    "react-dom/client",
    "@storybook/manager-api"
  ],
  noExternal: ["pixelmatch"]
});
