import { MimicryError } from "./errors.js";
import { readPng, writePng } from "./png.js";

export async function generateHeatmap(
  figmaPngPath: string,
  storyPngPath: string,
  heatmapPngPath: string
): Promise<void> {
  const figmaImage = await readPng(figmaPngPath);
  const storyImage = await readPng(storyPngPath);

  if (
    figmaImage.width !== storyImage.width ||
    figmaImage.height !== storyImage.height
  ) {
    throw new MimicryError(
      "DIMENSION_MISMATCH",
      `Image dimensions must match for heatmap generation. Figma: ${figmaImage.width}x${figmaImage.height}, Storybook: ${storyImage.width}x${storyImage.height}`
    );
  }

  const width = figmaImage.width;
  const height = figmaImage.height;
  const totalPixels = width * height;
  const heatmapData = Buffer.alloc(totalPixels * 4);

  for (let i = 0; i < totalPixels; i += 1) {
    const offset = i * 4;

    const rf = figmaImage.data[offset];
    const gf = figmaImage.data[offset + 1];
    const bf = figmaImage.data[offset + 2];
    const af = figmaImage.data[offset + 3];

    const rs = storyImage.data[offset];
    const gs = storyImage.data[offset + 1];
    const bs = storyImage.data[offset + 2];
    const as = storyImage.data[offset + 3];

    // Composite over white
    const alphaF = af / 255;
    const rfc = rf * alphaF + 255 * (1 - alphaF);
    const gfc = gf * alphaF + 255 * (1 - alphaF);
    const bfc = bf * alphaF + 255 * (1 - alphaF);

    const alphaS = as / 255;
    const rsc = rs * alphaS + 255 * (1 - alphaS);
    const gsc = gs * alphaS + 255 * (1 - alphaS);
    const bsc = bs * alphaS + 255 * (1 - alphaS);

    // Calculate RGB delta
    const deltaR = Math.abs(rfc - rsc);
    const deltaG = Math.abs(gfc - gsc);
    const deltaB = Math.abs(bfc - bsc);

    // Convert delta to intensity
    const intensity = Math.min(
      255,
      Math.max(0, Math.round(Math.max(deltaR, deltaG, deltaB)))
    );

    // Generate transparent-to-red heatmap
    heatmapData[offset] = 255; // Red
    heatmapData[offset + 1] = 0; // Green
    heatmapData[offset + 2] = 0; // Blue
    heatmapData[offset + 3] = intensity; // Alpha (intensity)
  }

  await writePng(heatmapPngPath, {
    width,
    height,
    data: heatmapData
  });
}
