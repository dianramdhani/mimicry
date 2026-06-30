import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it, vi } from "vitest";

import { DoctorService } from "../../src/core/doctor.js";
import { sha256File } from "../../src/core/png.js";
import { pngFixtures } from "../fixtures/png/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tmpDir = path.resolve(__dirname, "../tmp-doctor-test");
const registryPath = path.join(tmpDir, "registry.json");
const cacheDir = path.join(tmpDir, "cache");

describe("DoctorService", () => {
  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("reports missing registry and token", async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });

    const doctor = new DoctorService({
      registryPath,
      cacheDir
    });

    const result = await doctor.run();
    expect(result.ok).toBe(false);
    expect(result.checks.find((check) => check.name === "registry")?.ok).toBe(
      false
    );
    expect(
      result.checks.find((check) => check.name === "figma-token")?.ok
    ).toBe(false);
  });

  it("validates strict cache when enabled", async () => {
    await fs.mkdir(path.dirname(registryPath), { recursive: true });
    await fs.mkdir(path.join(cacheDir, "story-1"), { recursive: true });
    await fs.writeFile(
      registryPath,
      JSON.stringify(
        {
          version: 1,
          stories: {
            "story-1": {
              storyId: "story-1",
              figmaUrl: "https://www.figma.com/file/FILE_KEY/name?node-id=1:2",
              fileKey: "FILE_KEY",
              nodeId: "1:2",
              figmaImagePath: path.relative(
                process.cwd(),
                path.join(cacheDir, "story-1", "figma.png")
              ),
              figmaWidth: pngFixtures.identicalBase.width,
              figmaHeight: pngFixtures.identicalBase.height
            }
          }
        },
        null,
        2
      )
    );
    await fs.copyFile(
      pngFixtures.identicalBase.path,
      path.join(cacheDir, "story-1", "figma.png")
    );
    const hash = await sha256File(path.join(cacheDir, "story-1", "figma.png"));
    const registry = JSON.parse(await fs.readFile(registryPath, "utf-8"));
    registry.stories["story-1"].figmaImageHash = `sha256:${hash}`;
    await fs.writeFile(registryPath, JSON.stringify(registry, null, 2));

    process.env.FIGMA_TOKEN = "test-token";
    const doctor = new DoctorService({
      registryPath,
      cacheDir,
      strictCache: true
    });

    const result = await doctor.run({ checkFigma: true });
    expect(result.ok).toBe(true);
    expect(result.storyChecks).toHaveLength(1);
    expect(result.storyChecks[0].ok).toBe(true);
  });

  it("does not call Figma API unless checkFigma is set", async () => {
    await fs.mkdir(path.dirname(registryPath), { recursive: true });
    await fs.mkdir(path.join(cacheDir, "story-1"), { recursive: true });
    await fs.writeFile(
      registryPath,
      JSON.stringify({ version: 1, stories: {} }, null, 2)
    );

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const doctor = new DoctorService({
      registryPath,
      cacheDir
    });

    await doctor.run();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
