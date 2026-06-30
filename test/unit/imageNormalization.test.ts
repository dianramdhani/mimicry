import { describe, expect, it } from "vitest";

import { normalizeImageSize } from "../../src/core/imageNormalization.js";
import { pngFixtures } from "../fixtures/png/index.js";

describe("Image Size Normalization", () => {
  it("succeeds with strict-size if dimensions match", async () => {
    const result = await normalizeImageSize(
      pngFixtures.identicalBase.path,
      pngFixtures.identicalCopy.path,
      "strict-size"
    );

    expect(result).toEqual({ width: 2, height: 2 });
  });

  it("fails with strict-size and DIMENSION_MISMATCH if dimensions differ", async () => {
    await expect(
      normalizeImageSize(
        pngFixtures.identicalBase.path,
        pngFixtures.sizeLarge.path,
        "strict-size"
      )
    ).rejects.toThrow(
      expect.objectContaining({
        code: "DIMENSION_MISMATCH",
        message: expect.stringContaining(
          "Figma image is 2x2, but Storybook screenshot is 3x2"
        )
      })
    );
  });

  it("fails and stubs resize-to-figma and resize-to-story modes", async () => {
    await expect(
      normalizeImageSize(
        pngFixtures.identicalBase.path,
        pngFixtures.identicalCopy.path,
        "resize-to-figma"
      )
    ).rejects.toThrow(
      expect.objectContaining({
        code: "UNEXPECTED_ERROR",
        message: expect.stringContaining("not implemented yet")
      })
    );

    await expect(
      normalizeImageSize(
        pngFixtures.identicalBase.path,
        pngFixtures.identicalCopy.path,
        "resize-to-story"
      )
    ).rejects.toThrow(
      expect.objectContaining({
        code: "UNEXPECTED_ERROR",
        message: expect.stringContaining("not implemented yet")
      })
    );
  });

  it("fails with INVALID_ARGUMENT if comparison mode is invalid", async () => {
    await expect(
      normalizeImageSize(
        pngFixtures.identicalBase.path,
        pngFixtures.identicalCopy.path,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        "invalid-mode" as any
      )
    ).rejects.toThrow(
      expect.objectContaining({
        code: "INVALID_ARGUMENT",
        message: expect.stringContaining("Invalid comparison mode")
      })
    );
  });
});
