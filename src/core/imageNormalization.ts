import type { ComparisonMode } from "../types/index.js";
import { MimicryError } from "./errors.js";
import { inspectPng } from "./png.js";

export interface ImageNormalizationResult {
  width: number;
  height: number;
}

export async function normalizeImageSize(
  figmaPngPath: string,
  storyPngPath: string,
  mode: ComparisonMode = "strict-size"
): Promise<ImageNormalizationResult> {
  const figmaSize = await inspectPng(figmaPngPath);
  const storySize = await inspectPng(storyPngPath);

  if (mode === "strict-size") {
    if (
      figmaSize.width !== storySize.width ||
      figmaSize.height !== storySize.height
    ) {
      throw new MimicryError(
        "DIMENSION_MISMATCH",
        `Image dimension mismatch: Figma image is ${figmaSize.width}x${figmaSize.height}, but Storybook screenshot is ${storySize.width}x${storySize.height}.`
      );
    }
    return figmaSize;
  }

  if (mode === "resize-to-figma" || mode === "resize-to-story") {
    throw new MimicryError(
      "UNEXPECTED_ERROR",
      `Comparison mode "${mode}" is not implemented yet. Only "strict-size" is supported.`
    );
  }

  throw new MimicryError(
    "INVALID_ARGUMENT",
    `Invalid comparison mode: "${mode}"`
  );
}
