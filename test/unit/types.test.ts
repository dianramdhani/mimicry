import { describe, expect, expectTypeOf, it } from "vitest";

import type {
  CompareResult,
  DoctorResult,
  MimicryConfig,
  PanelState,
  PreviewMode
} from "../../src/index.js";
import { packageName } from "../../src/index.js";

describe("shared types", () => {
  it("keeps the root entrypoint usable alongside exported types", () => {
    expect(packageName).toBe("storybook-addon-mimicry");
  });

  it("exports the planned model shapes from the root entrypoint", () => {
    expectTypeOf<MimicryConfig>().toMatchTypeOf<{
      storybookUrl?: string;
      comparisonMode?: "strict-size" | "resize-to-figma" | "resize-to-story";
    }>();

    expectTypeOf<PreviewMode>().toEqualTypeOf<
      "side-by-side" | "overlay" | "slider" | "diff" | "heatmap"
    >();

    expectTypeOf<CompareResult>().toMatchTypeOf<{
      status: "passed" | "failed" | "missing-cache" | "error";
      source: "cache";
    }>();

    expectTypeOf<PanelState>().toMatchTypeOf<{
      status:
        | "not-linked"
        | "linked"
        | "missing-cache"
        | "cached"
        | "compared"
        | "error";
    }>();

    expectTypeOf<DoctorResult>().toMatchTypeOf<{
      ok: boolean;
      summary: string;
    }>();
  });
});
