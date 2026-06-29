import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { build } from "tsup";

const distDir = join(tmpdir(), `mimicry-build-smoke-${Date.now()}`);

try {
  await build({
    entry: {
      index: "src/index.ts",
      manager: "src/manager.tsx",
      preview: "src/preview.ts",
      preset: "src/preset.ts",
      cli: "src/cli.ts"
    },
    format: ["esm", "cjs"],
    dts: false,
    sourcemap: false,
    clean: true,
    splitting: false,
    target: "node20",
    silent: true,
    outDir: distDir
  });

  const presetCjs = await import(`file://${join(distDir, "preset.cjs")}`);
  const presetEsm = await import(`file://${join(distDir, "preset.js")}`);

  const result = [
    await presetCjs.managerEntries(),
    await presetCjs.previewAnnotations(),
    await presetEsm.managerEntries(),
    await presetEsm.previewAnnotations()
  ];

  if (
    JSON.stringify(result) !==
    JSON.stringify([
      ["storybook-addon-mimicry/manager"],
      ["storybook-addon-mimicry/preview"],
      ["storybook-addon-mimicry/manager"],
      ["storybook-addon-mimicry/preview"]
    ])
  ) {
    throw new Error("Preset smoke check failed");
  }

  console.log("build smoke check passed");
} finally {
  rmSync(distDir, { recursive: true, force: true });
}
