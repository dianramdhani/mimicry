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
