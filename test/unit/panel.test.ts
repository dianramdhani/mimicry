import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  loadPreviewModePreference,
  MimicryPanel,
  requestMimicryEndpoint,
  resolvePanelStatus,
  savePreviewModePreference,
  StatusSummary
} from "../../src/panel/MimicryPanel.js";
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
  similarity: 99.5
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
    expect(html).toContain("Similarity: 99.5%");
  });

  it("renders link, sync, compare, and advanced controls", () => {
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
    expect(html).toContain("Advanced");
    expect(html).toContain("Preview mode");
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
