import { describe, expect, it, vi } from "vitest";

import {
  defineMimicryParameters,
  getMimicryPreviewParameters,
  parameters
} from "../../src/preview.js";

describe("preview annotation", () => {
  it("exports safe default preview parameters", () => {
    expect(parameters).toEqual({
      mimicry: {
        disabled: false
      }
    });
  });

  it("defines typed story metadata for future helper usage", () => {
    expect(
      defineMimicryParameters({
        storyId: "components-button--primary",
        figmaUrl: "https://www.figma.com/design/file?node-id=1-2",
        threshold: 97,
        disabled: false,
        note: "primary visual baseline"
      })
    ).toEqual({
      mimicry: {
        storyId: "components-button--primary",
        figmaUrl: "https://www.figma.com/design/file?node-id=1-2",
        fileKey: undefined,
        nodeId: undefined,
        threshold: 97,
        disabled: false,
        note: "primary visual baseline"
      }
    });
  });

  it("reads only parameter metadata without side effects", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const originalToken = process.env.FIGMA_TOKEN;
    process.env.FIGMA_TOKEN = "preview-token";

    expect(
      getMimicryPreviewParameters({
        mimicry: {
          storyId: "components-card--default",
          fileKey: "abc",
          nodeId: "1:2",
          threshold: Number.NaN,
          disabled: true
        }
      })
    ).toEqual({
      storyId: "components-card--default",
      figmaUrl: undefined,
      fileKey: "abc",
      nodeId: "1:2",
      threshold: undefined,
      disabled: true,
      note: undefined
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(process.env.FIGMA_TOKEN).toBe("preview-token");

    if (originalToken === undefined) {
      delete process.env.FIGMA_TOKEN;
    } else {
      process.env.FIGMA_TOKEN = originalToken;
    }
  });

  it("exports decorators array", async () => {
    const { decorators } = await import("../../src/preview.js");
    expect(decorators).toBeDefined();
    expect(Array.isArray(decorators)).toBe(true);
    expect(decorators.length).toBe(2);
  });
});
