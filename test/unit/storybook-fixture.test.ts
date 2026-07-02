import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureDir = path.resolve(__dirname, "../fixtures/storybook");

describe("storybook fixture skeleton", () => {
  it("has all the required files and directories", async () => {
    const packageJsonPath = path.join(fixtureDir, "package.json");
    const tsconfigJsonPath = path.join(fixtureDir, "tsconfig.json");
    const mainTsPath = path.join(fixtureDir, ".storybook/main.ts");
    const previewTsPath = path.join(fixtureDir, ".storybook/preview.ts");
    const buttonPath = path.join(fixtureDir, "src/Button.tsx");
    const buttonStoriesPath = path.join(fixtureDir, "src/Button.stories.tsx");

    // Check existence
    await expect(fs.access(packageJsonPath)).resolves.not.toThrow();
    await expect(fs.access(tsconfigJsonPath)).resolves.not.toThrow();
    await expect(fs.access(mainTsPath)).resolves.not.toThrow();
    await expect(fs.access(previewTsPath)).resolves.not.toThrow();
    await expect(fs.access(buttonPath)).resolves.not.toThrow();
    await expect(fs.access(buttonStoriesPath)).resolves.not.toThrow();

    // Verify package.json script / name
    const packageJson = JSON.parse(await fs.readFile(packageJsonPath, "utf-8"));
    expect(packageJson.name).toBe("storybook-fixture");
    expect(packageJson.scripts.storybook).toBe(
      "storybook dev -p 39255 --no-open"
    );

    // Verify stories file contains expected stories
    const storiesContent = await fs.readFile(buttonStoriesPath, "utf-8");
    expect(storiesContent).toContain("Static");
    expect(storiesContent).toContain("PredictableDimensions");
    expect(storiesContent).toContain("AsyncSimulation");
    expect(storiesContent).toContain("MimicryReadyHook");
    expect(storiesContent).toContain("fontDelay");
    expect(storiesContent).toContain("fontFamily");
  });
});
