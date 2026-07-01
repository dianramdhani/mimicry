import { describe, expect, it, vi } from "vitest";

import {
  applyMimicryViteMiddleware,
  createMimicryPreset,
  managerEntries,
  previewAnnotations,
  registerMimicryMiddleware
} from "../../src/preset.js";

describe("preset", () => {
  it("returns package subpath entries for manager and preview", async () => {
    const manager = await managerEntries();
    expect(manager).toHaveLength(1);
    expect(manager[0].endsWith("manager.js")).toBe(true);

    const preview = await previewAnnotations();
    expect(preview).toHaveLength(1);
    expect(preview[0].endsWith("preview.js")).toBe(true);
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

    expect(preset.addons).toHaveLength(2);
    expect(preset.addons[0].endsWith("manager.js")).toBe(true);
    expect(preset.addons[1].endsWith("preview.js")).toBe(true);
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

    const registrations: Array<{
      path: string;
      handler: (
        req: never,
        res: never,
        next: () => void
      ) => Promise<void> | void;
    }> = [];
    const server = {
      middlewares: {
        use(path: string, handler: (typeof registrations)[number]["handler"]) {
          registrations.push({ path, handler });
        }
      }
    };

    await applyMimicryViteMiddleware(server, registration);

    expect(registrations.map((entry) => entry.path)).toEqual([
      "/mimicry/status",
      "/mimicry/link",
      "/mimicry/sync",
      "/mimicry/compare",
      "/mimicry/asset",
      "/mimicry/registry"
    ]);

    const next = vi.fn();
    const response = {
      setHeader: vi.fn(),
      end: vi.fn(),
      statusCode: 0
    };
    await registrations[0]?.handler(
      { method: "POST", url: "/mimicry/status" } as never,
      response as never,
      next
    );

    expect(next).toHaveBeenCalledOnce();
  });
});
