import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

import { computeDiff } from "../../src/core/diff.js";
import { pngFixtures } from "../fixtures/png/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tempDiffPath = path.resolve(__dirname, "../tmp-diff-output.png");

describe("Diff Service", () => {
  afterEach(async () => {
    try {
      await fs.unlink(tempDiffPath);
    } catch {
      // ignore
    }
  });

  it("handles identical images correctly", async () => {
    const result = await computeDiff(
      pngFixtures.identicalBase.path,
      pngFixtures.identicalCopy.path,
      tempDiffPath
    );

    expect(result).toEqual({
      diffPixels: 0,
      totalPixels: 4,
      mismatchPercentage: 0,
      similarity: 100
    });

    // Check that diff.png file was created
    await expect(fs.access(tempDiffPath)).resolves.not.toThrow();
  });

  it("handles partial mismatch images correctly", async () => {
    const result = await computeDiff(
      pngFixtures.mismatchBase.path,
      pngFixtures.mismatchVariant.path,
      tempDiffPath
    );

    expect(result).toEqual({
      diffPixels: 1,
      totalPixels: 4,
      mismatchPercentage: 25,
      similarity: 75
    });

    await expect(fs.access(tempDiffPath)).resolves.not.toThrow();
  });

  it("ignores specified regions correctly", async () => {
    // If we ignore the whole image, diff should be 0
    const resultIgnoreAll = await computeDiff(
      pngFixtures.mismatchBase.path,
      pngFixtures.mismatchVariant.path,
      tempDiffPath,
      {
        ignoreRegions: [{ x: 0, y: 0, width: 2, height: 2 }]
      }
    );

    expect(resultIgnoreAll).toEqual({
      diffPixels: 0,
      totalPixels: 4,
      mismatchPercentage: 0,
      similarity: 100
    });

    // If we ignore only a 1x1 region that contains the mismatch, diff should also be 0
    // Let's test with regions at different coordinates to find the mismatched pixel
    let resolvedWithIgnore = false;
    for (let x = 0; x < 2; x++) {
      for (let y = 0; y < 2; y++) {
        const res = await computeDiff(
          pngFixtures.mismatchBase.path,
          pngFixtures.mismatchVariant.path,
          tempDiffPath,
          {
            ignoreRegions: [{ x, y, width: 1, height: 1 }]
          }
        );
        if (res.diffPixels === 0) {
          resolvedWithIgnore = true;
          expect(res.similarity).toBe(100);
        }
      }
    }
    expect(resolvedWithIgnore).toBe(true);
  });

  it("throws DIMENSION_MISMATCH if dimensions differ", async () => {
    await expect(
      computeDiff(
        pngFixtures.sizeSmall.path,
        pngFixtures.sizeLarge.path,
        tempDiffPath
      )
    ).rejects.toThrow(
      expect.objectContaining({
        code: "DIMENSION_MISMATCH"
      })
    );
  });
});
