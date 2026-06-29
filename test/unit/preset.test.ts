import { describe, expect, it } from "vitest";

import { managerEntries, previewAnnotations } from "../../src/preset.js";

describe("preset", () => {
  it("returns package subpath entries for manager and preview", async () => {
    await expect(managerEntries()).resolves.toEqual([
      "storybook-addon-mimicry/manager"
    ]);
    await expect(previewAnnotations()).resolves.toEqual([
      "storybook-addon-mimicry/preview"
    ]);
  });
});
