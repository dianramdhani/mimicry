import { describe, expect, it } from "vitest";

import {
  createMimicryPreset,
  managerEntries,
  previewAnnotations,
  registerMimicryMiddleware
} from "../../src/preset.js";

describe("preset", () => {
  it("returns package subpath entries for manager and preview", async () => {
    await expect(managerEntries()).resolves.toEqual([
      "storybook-addon-mimicry/manager"
    ]);
    await expect(previewAnnotations()).resolves.toEqual([
      "storybook-addon-mimicry/preview"
    ]);
  });

  it("registers middleware endpoints with the configured project root", async () => {
    const registration = await registerMimicryMiddleware({
      projectRoot: "/tmp/project",
      framework: "vite",
      storybookVersion: 8
    });

    expect(registration.projectRoot).toBe("/tmp/project");
    expect(registration.framework).toBe("vite");
    expect(registration.storybookVersion).toBe(8);
    expect(registration.endpoints).toEqual([
      { method: "GET", path: "/mimicry/status" },
      { method: "POST", path: "/mimicry/link" },
      { method: "POST", path: "/mimicry/sync" },
      { method: "POST", path: "/mimicry/compare" },
      { method: "GET", path: "/mimicry/asset" },
      { method: "GET", path: "/mimicry/registry" }
    ]);
  });

  it("creates a preset facade that exposes middleware registration", async () => {
    const preset = await createMimicryPreset({
      projectRoot: "/tmp/project",
      storybookVersion: 7
    });

    expect(preset.features.buildStoriesJson).toBe(true);
    expect(preset.middleware.storybookVersion).toBe(7);
  });

  it("rejects unsupported Storybook versions", async () => {
    await expect(
      registerMimicryMiddleware({
        storybookVersion: 9 as 7 | 8
      })
    ).rejects.toThrow(/Unsupported Storybook version/);
  });
});
