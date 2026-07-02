import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildAssetUrl,
  loadPreviewModePreference,
  MimicryPanel,
  PreviewCanvas,
  requestMimicryEndpoint,
  resolvePanelStatus,
  resolveParameterMetadataWarning,
  savePreviewModePreference,
  StatusSummary
} from "../../src/panel/MimicryPanel.js";
import type { MimicryPreviewParameters } from "../../src/preview.js";
import type {
  CompareResult,
  StoryFigmaMapping
} from "../../src/types/index.js";

const mapping: StoryFigmaMapping = {
  storyId: "components-button--primary",
  figmaUrl: "https://www.figma.com/design/file?node-id=1-2",
  fileKey: "file",
  nodeId: "1:2"
};

const cachedMapping: StoryFigmaMapping = {
  ...mapping,
  figmaImagePath: "components-button--primary/figma.png"
};

const passedCompare: CompareResult = {
  storyId: mapping.storyId,
  status: "passed",
  source: "cache",
  passed: true,
  similarity: 99.5,
  threshold: 98,
  figmaImage: "components-button--primary/figma.png",
  storyImage: "components-button--primary/story.png",
  diffImage: "components-button--primary/diff.png",
  heatmapImage: "components-button--primary/heatmap.png"
};

describe("MimicryPanel UI", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("resolves minimal panel wireframe states", () => {
    expect(resolvePanelStatus({})).toBe("not-linked");
    expect(resolvePanelStatus({ mapping })).toBe("missing-cache");
    expect(resolvePanelStatus({ mapping, missingCache: true })).toBe(
      "missing-cache"
    );
    expect(resolvePanelStatus({ mapping: cachedMapping })).toBe("cached");
    expect(
      resolvePanelStatus({
        mapping: cachedMapping,
        compareResult: passedCompare
      })
    ).toBe("compared-passed");
    expect(
      resolvePanelStatus({
        mapping: cachedMapping,
        compareResult: { ...passedCompare, passed: false, status: "failed" }
      })
    ).toBe("compared-failed");
  });

  it("renders status summary and active story", () => {
    const html = renderToStaticMarkup(
      React.createElement(StatusSummary, {
        status: "compared-passed",
        storyId: mapping.storyId,
        mapping: cachedMapping,
        compareResult: passedCompare
      })
    );

    expect(html).toContain("Compared, passed");
    expect(html).toContain("components-button--primary");
    expect(html).toContain(">Similarity<");
    expect(html).toContain("99.5%");
    expect(html).toContain(">Threshold<");
    expect(html).toContain("98%");
  });

  it("renders compared-failed as below-threshold with clearer context", () => {
    const html = renderToStaticMarkup(
      React.createElement(StatusSummary, {
        status: "compared-failed",
        storyId: mapping.storyId,
        mapping: cachedMapping,
        compareResult: {
          ...passedCompare,
          passed: false,
          status: "failed",
          similarity: 44.74,
          threshold: 94
        }
      })
    );

    expect(html).toContain("Compared, below threshold");
    expect(html).toContain("Below threshold");
    expect(html).toContain(">Similarity<");
    expect(html).toContain("44.74%");
    expect(html).toContain(">Threshold<");
    expect(html).toContain("94%");
  });

  it("renders link, sync, compare, and controls directly", () => {
    const html = renderToStaticMarkup(
      React.createElement(MimicryPanel, {
        storyId: mapping.storyId,
        initialState: {
          mapping: cachedMapping,
          compareResult: passedCompare
        }
      })
    );

    expect(html).toContain("Figma URL");
    expect(html).toContain("Sync");
    expect(html).toContain("Compare");
    expect(html).toContain("Preview mode");
    expect(html).toContain("Zoom");
    expect(html).not.toContain("Advanced");
    expect(html).not.toContain("<details");
  });

  it("prefills the figma url input from the registry mapping", () => {
    const html = renderToStaticMarkup(
      React.createElement(MimicryPanel, {
        storyId: mapping.storyId,
        initialState: {
          mapping: cachedMapping
        }
      })
    );

    expect(html).toContain('aria-label="Figma URL"');
    expect(html).toContain(`value="${cachedMapping.figmaUrl}"`);
  });

  it("shows compare threshold directly below the figma url input", () => {
    const html = renderToStaticMarkup(
      React.createElement(MimicryPanel, {
        storyId: mapping.storyId,
        initialState: {
          mapping: cachedMapping
        },
        previewParameters: {
          threshold: 44
        } satisfies MimicryPreviewParameters
      })
    );

    expect(html).toContain('aria-label="Compare threshold"');
    expect(html).toContain('value="44"');
  });

  it("treats story parameters as read-only helper metadata", () => {
    expect(
      resolveParameterMetadataWarning({
        previewParameters: {
          figmaUrl: "https://www.figma.com/design/file?node-id=1-2",
          nodeId: "1:2"
        }
      })
    ).toContain("registry mapping is still required");
    expect(
      resolveParameterMetadataWarning({
        mapping,
        previewParameters: {
          figmaUrl: "https://www.figma.com/design/other?node-id=3-4",
          nodeId: "3:4"
        }
      })
    ).toContain("Registry remains the source of truth");
    expect(resolvePanelStatus({})).toBe("not-linked");
  });

  it("builds asset endpoint URLs for preview images", () => {
    expect(buildAssetUrl("story/id/figma.png")).toBe(
      "/mimicry/asset?path=story%2Fid%2Ffigma.png"
    );
    expect(buildAssetUrl(undefined)).toBeUndefined();
  });

  it("renders side-by-side preview images through the asset endpoint", () => {
    const html = renderToStaticMarkup(
      React.createElement(PreviewCanvas, {
        diffUrl: buildAssetUrl(passedCompare.diffImage),
        figmaUrl: buildAssetUrl(passedCompare.figmaImage),
        heatmapUrl: buildAssetUrl(passedCompare.heatmapImage),
        mode: "side-by-side",
        opacity: 0.5,
        compareResult: passedCompare,
        onOpacityChange: () => undefined,
        onSliderChange: () => undefined,
        onZoomChange: () => undefined,
        sliderPercentage: 50,
        storyUrl: buildAssetUrl(passedCompare.storyImage),
        zoom: 1
      })
    );

    expect(html).toContain("/mimicry/asset?path=");
    expect(html).toContain("Figma reference");
    expect(html).toContain("Story screenshot");
    expect(html).not.toContain('src="components-button--primary');
  });

  it("renders overlay and slider preview modes", () => {
    const overlay = renderToStaticMarkup(
      React.createElement(PreviewCanvas, {
        figmaUrl: buildAssetUrl(passedCompare.figmaImage),
        mode: "overlay",
        opacity: 0.5,
        compareResult: passedCompare,
        onOpacityChange: () => undefined,
        onSliderChange: () => undefined,
        onZoomChange: () => undefined,
        sliderPercentage: 50,
        storyUrl: buildAssetUrl(passedCompare.storyImage),
        zoom: 1
      })
    );
    const slider = renderToStaticMarkup(
      React.createElement(PreviewCanvas, {
        figmaUrl: buildAssetUrl(passedCompare.figmaImage),
        mode: "slider",
        opacity: 0.5,
        compareResult: passedCompare,
        onOpacityChange: () => undefined,
        onSliderChange: () => undefined,
        onZoomChange: () => undefined,
        sliderPercentage: 50,
        storyUrl: buildAssetUrl(passedCompare.storyImage),
        zoom: 1
      })
    );

    expect(overlay).toContain("Figma overlay");
    expect(overlay).toContain("opacity:0.5"); // default overlayOpacity
    expect(overlay).toContain("Overlay opacity"); // opacity control rendered inline
    expect(slider).toContain("Story screenshot");
    expect(slider).toContain("Figma expected");
    expect(slider).toContain("clip-path");
    expect(slider).toContain("Compare slider position");
    expect(slider).toContain("Preview zoom");
  });

  it("renders diff and heatmap modes with empty states for missing assets", () => {
    const diff = renderToStaticMarkup(
      React.createElement(PreviewCanvas, {
        diffUrl: buildAssetUrl(passedCompare.diffImage),
        mode: "diff",
        opacity: 0.5,
        compareResult: passedCompare,
        onOpacityChange: () => undefined,
        onSliderChange: () => undefined,
        onZoomChange: () => undefined,
        sliderPercentage: 50,
        zoom: 1
      })
    );
    const heatmap = renderToStaticMarkup(
      React.createElement(PreviewCanvas, {
        heatmapUrl: buildAssetUrl(passedCompare.heatmapImage),
        mode: "heatmap",
        opacity: 0.5,
        compareResult: passedCompare,
        figmaUrl: buildAssetUrl(passedCompare.figmaImage),
        onOpacityChange: () => undefined,
        onSliderChange: () => undefined,
        onZoomChange: () => undefined,
        sliderPercentage: 50,
        storyUrl: buildAssetUrl(passedCompare.storyImage),
        zoom: 1
      })
    );
    const missingDiff = renderToStaticMarkup(
      React.createElement(PreviewCanvas, {
        diffUrl: undefined,
        mode: "diff",
        opacity: 0.5,
        compareResult: { ...passedCompare, diffImage: undefined },
        onOpacityChange: () => undefined,
        onSliderChange: () => undefined,
        onZoomChange: () => undefined,
        sliderPercentage: 50,
        zoom: 1
      })
    );

    expect(diff).toContain("Visual diff");
    expect(diff).toContain("Preview zoom"); // zoom control rendered inline
    expect(heatmap).toContain("Heatmap overlay");
    expect(heatmap).toContain("opacity:0.5"); // default heatmapOpacity
    expect(heatmap).toContain("Heatmap opacity"); // opacity control rendered inline
    expect(missingDiff).toContain("Diff image is not available.");
  });

  it("stores preview mode preference in localStorage-compatible storage", () => {
    const storage = new Map<string, string>();
    const localStorageLike = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value)
    };

    expect(loadPreviewModePreference(localStorageLike)).toBe("side-by-side");
    savePreviewModePreference("heatmap", localStorageLike);
    expect(loadPreviewModePreference(localStorageLike)).toBe("heatmap");
  });

  it("requests Mimicry REST endpoints and unwraps safe data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ ok: true, data: { ok: true, value: 1 } })
      })
    );

    await expect(
      requestMimicryEndpoint<{ ok: true; value: number }>("/mimicry/status")
    ).resolves.toEqual({ ok: true, value: 1 });
    expect(fetch).toHaveBeenCalledWith(
      "/mimicry/status",
      expect.objectContaining({
        headers: expect.objectContaining({
          "content-type": "application/json"
        })
      })
    );
  });

  it("surfaces REST endpoint errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({
          ok: false,
          error: { message: "Storybook is not reachable" }
        })
      })
    );

    await expect(requestMimicryEndpoint("/mimicry/compare")).rejects.toThrow(
      /Storybook is not reachable/
    );
  });
});
