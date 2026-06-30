import pixelmatch from "pixelmatch";

import { MimicryError } from "./errors.js";
import { readPng, writePng } from "./png.js";

export interface DiffResult {
  diffPixels: number;
  totalPixels: number;
  mismatchPercentage: number;
  similarity: number;
}

export interface DiffOptions {
  threshold?: number;
}

export async function computeDiff(
  figmaPngPath: string,
  storyPngPath: string,
  diffPngPath: string,
  options: DiffOptions = {}
): Promise<DiffResult> {
  const figmaImage = await readPng(figmaPngPath);
  const storyImage = await readPng(storyPngPath);

  if (
    figmaImage.width !== storyImage.width ||
    figmaImage.height !== storyImage.height
  ) {
    throw new MimicryError(
      "DIMENSION_MISMATCH",
      `Image dimensions must match for diffing. Figma: ${figmaImage.width}x${figmaImage.height}, Storybook: ${storyImage.width}x${storyImage.height}`
    );
  }

  const width = figmaImage.width;
  const height = figmaImage.height;
  const totalPixels = width * height;

  const diffData = Buffer.alloc(totalPixels * 4);
  const threshold = options.threshold ?? 0.1;

  const diffPixels = pixelmatch(
    figmaImage.data,
    storyImage.data,
    diffData,
    width,
    height,
    {
      threshold,
      includeAA: false
    }
  );

  await writePng(diffPngPath, {
    width,
    height,
    data: diffData
  });

  const mismatchPercentage =
    Math.round((diffPixels / totalPixels) * 100 * 100) / 100;
  const similarity =
    Math.round((1 - diffPixels / totalPixels) * 100 * 100) / 100;

  return {
    diffPixels,
    totalPixels,
    mismatchPercentage,
    similarity
  };
}
