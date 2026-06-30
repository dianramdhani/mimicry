import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

import { generateHeatmap } from "../../src/core/heatmap.js";
import { readPng } from "../../src/core/png.js";
import { pngFixtures } from "../fixtures/png/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tempHeatmapPath = path.resolve(__dirname, "../tmp-heatmap-output.png");

describe("Heatmap Service", () => {
  afterEach(async () => {
    try {
      await fs.unlink(tempHeatmapPath);
    } catch {
      // ignore
    }
  });

  it("generates correct heatmap for identical images (fully transparent output)", async () => {
    await generateHeatmap(
      pngFixtures.identicalBase.path,
      pngFixtures.identicalCopy.path,
      tempHeatmapPath
    );

    // Verify heatmap file is created
    await expect(fs.access(tempHeatmapPath)).resolves.not.toThrow();

    // The output heatmap must be completely red but with alpha = 0 (since they are identical)
    const heatmap = await readPng(tempHeatmapPath);
    expect(heatmap.width).toBe(2);
    expect(heatmap.height).toBe(2);

    for (let i = 0; i < heatmap.data.length; i += 4) {
      expect(heatmap.data[i]).toBe(255); // R
      expect(heatmap.data[i + 1]).toBe(0); // G
      expect(heatmap.data[i + 2]).toBe(0); // B
      expect(heatmap.data[i + 3]).toBe(0); // A (intensity = 0)
    }
  });

  it("composites over white and calculates correct red intensity for mismatch variant", async () => {
    await generateHeatmap(
      pngFixtures.mismatchBase.path,
      pngFixtures.mismatchVariant.path,
      tempHeatmapPath
    );

    const figma = await readPng(pngFixtures.mismatchBase.path);
    const story = await readPng(pngFixtures.mismatchVariant.path);
    const heatmap = await readPng(tempHeatmapPath);

    for (let i = 0; i < heatmap.data.length; i += 4) {
      const rf = figma.data[i];
      const gf = figma.data[i + 1];
      const bf = figma.data[i + 2];
      const af = figma.data[i + 3];

      const rs = story.data[i];
      const gs = story.data[i + 1];
      const bs = story.data[i + 2];
      const as = story.data[i + 3];

      // Composite over white
      const alphaF = af / 255;
      const rfc = rf * alphaF + 255 * (1 - alphaF);
      const gfc = gf * alphaF + 255 * (1 - alphaF);
      const bfc = bf * alphaF + 255 * (1 - alphaF);

      const alphaS = as / 255;
      const rsc = rs * alphaS + 255 * (1 - alphaS);
      const gsc = gs * alphaS + 255 * (1 - alphaS);
      const bsc = bs * alphaS + 255 * (1 - alphaS);

      const deltaR = Math.abs(rfc - rsc);
      const deltaG = Math.abs(gfc - gsc);
      const deltaB = Math.abs(bfc - bsc);

      const expectedAlpha = Math.round(Math.max(deltaR, deltaG, deltaB));

      expect(heatmap.data[i]).toBe(255); // Red
      expect(heatmap.data[i + 1]).toBe(0); // Green
      expect(heatmap.data[i + 2]).toBe(0); // Blue
      expect(heatmap.data[i + 3]).toBe(expectedAlpha); // Intensity
    }
  });

  it("handles alpha base/variant transparency calculations correctly", async () => {
    await generateHeatmap(
      pngFixtures.alphaBase.path,
      pngFixtures.alphaVariant.path,
      tempHeatmapPath
    );

    const figma = await readPng(pngFixtures.alphaBase.path);
    const story = await readPng(pngFixtures.alphaVariant.path);
    const heatmap = await readPng(tempHeatmapPath);

    for (let i = 0; i < heatmap.data.length; i += 4) {
      const rf = figma.data[i];
      const gf = figma.data[i + 1];
      const bf = figma.data[i + 2];
      const af = figma.data[i + 3];

      const rs = story.data[i];
      const gs = story.data[i + 1];
      const bs = story.data[i + 2];
      const as = story.data[i + 3];

      const alphaF = af / 255;
      const rfc = rf * alphaF + 255 * (1 - alphaF);
      const gfc = gf * alphaF + 255 * (1 - alphaF);
      const bfc = bf * alphaF + 255 * (1 - alphaF);

      const alphaS = as / 255;
      const rsc = rs * alphaS + 255 * (1 - alphaS);
      const gsc = gs * alphaS + 255 * (1 - alphaS);
      const bsc = bs * alphaS + 255 * (1 - alphaS);

      const deltaR = Math.abs(rfc - rsc);
      const deltaG = Math.abs(gfc - gsc);
      const deltaB = Math.abs(bfc - bsc);

      const expectedAlpha = Math.round(Math.max(deltaR, deltaG, deltaB));

      expect(heatmap.data[i]).toBe(255);
      expect(heatmap.data[i + 3]).toBe(expectedAlpha);
    }
  });

  it("throws DIMENSION_MISMATCH if dimensions differ", async () => {
    await expect(
      generateHeatmap(
        pngFixtures.sizeSmall.path,
        pngFixtures.sizeLarge.path,
        tempHeatmapPath
      )
    ).rejects.toThrow(
      expect.objectContaining({
        code: "DIMENSION_MISMATCH"
      })
    );
  });
});
