import { describe, expect, it } from "vitest";

import {
  applyMimicryViteMiddleware,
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
    expect(registration.routes).toEqual([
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

    expect(preset.addons).toEqual([
      "storybook-addon-mimicry/manager",
      "storybook-addon-mimicry/preview"
    ]);
    expect(preset.features.buildStoriesJson).toBe(true);
    expect(preset.middleware.storybookVersion).toBe(7);
    const viteConfig = await preset.viteFinal({}, { storybookVersion: 7 });
    expect(viteConfig.mimicry).toMatchObject({
      projectRoot: expect.any(String),
      storybookVersion: 7
    });
    expect(Array.isArray(viteConfig.plugins)).toBe(true);
    expect(
      (viteConfig.plugins as Array<Record<string, unknown>>).some(
        (plugin) => plugin.name === "storybook-addon-mimicry:middleware"
      )
    ).toBe(true);
  });

  it("rejects webpack preset registration in the MVP", async () => {
    const preset = await createMimicryPreset({
      projectRoot: "/tmp/project",
      storybookVersion: 8
    });

    await expect(
      preset.webpackFinal({}, { storybookVersion: 8 })
    ).rejects.toThrow(/Webpack Storybook support is not enabled/);
  });

  it("rejects unsupported Storybook versions", async () => {
    await expect(
      registerMimicryMiddleware({
        storybookVersion: 9 as 7 | 8
      })
    ).rejects.toThrow(/Unsupported Storybook version/);
  });

  it("applies middleware routes to a server adapter", async () => {
    const registration = await registerMimicryMiddleware({
      projectRoot: "/tmp/project"
    });

    const calls: Array<{ method: string; path: string; handler: unknown }> = [];
    const server = {
      use: () => undefined,
      get(path: string, handler: unknown) {
        calls.push({ method: "get", path, handler });
      },
      post(path: string, handler: unknown) {
        calls.push({ method: "post", path, handler });
      }
    };

    registration.apply(server);

    expect(calls).toHaveLength(6);
    expect(calls[0]).toMatchObject({
      method: "get",
      path: "/mimicry/status"
    });
  });

  it("applies middleware through the Vite server adapter bridge", async () => {
    const registration = await registerMimicryMiddleware({
      projectRoot: "/tmp/project"
    });

    const calls: Array<{ method: string; path: string }> = [];
    const server = {
      use: () => undefined,
      get(path: string) {
        calls.push({ method: "get", path });
      },
      post(path: string) {
        calls.push({ method: "post", path });
      }
    };

    await applyMimicryViteMiddleware(server, registration);

    expect(calls).toHaveLength(6);
    expect(calls.at(-1)).toEqual({
      method: "get",
      path: "/mimicry/registry"
    });
  });
});
