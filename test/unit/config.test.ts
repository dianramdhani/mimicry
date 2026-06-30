import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  defaultConfig,
  loadConfig,
  resolveConfigPath,
  resolveThreshold
} from "../../src/index.js";

describe("config loader", () => {
  it("exposes the documented default config", () => {
    expect(defaultConfig).toEqual({
      storybookUrl: "http://localhost:6006",
      threshold: 98,
      registryPath: ".mimicry/registry.json",
      cacheDir: ".mimicry/cache",
      comparisonMode: "strict-size",
      strictCache: false,
      screenshotTimeoutMs: 10000,
      settleDelayMs: 300,
      viewport: undefined
    });
  });

  it("loads mimicry.config.ts with jiti and merges cli overrides", async () => {
    const cwd = await fs.mkdtemp(path.join(os.tmpdir(), "mimicry-config-"));
    const configPath = path.join(cwd, "mimicry.config.ts");

    await fs.writeFile(
      configPath,
      [
        "export default {",
        "  threshold: 93,",
        "  strictCache: true,",
        "  cacheDir: '.cache/custom',",
        "  screenshotTimeoutMs: 12000",
        "};"
      ].join("\n")
    );

    await expect(resolveConfigPath({ cwd })).resolves.toBe(configPath);

    await expect(
      loadConfig({
        cwd,
        overrides: {
          storybookUrl: "http://localhost:7007",
          settleDelayMs: 500
        }
      })
    ).resolves.toEqual({
      storybookUrl: "http://localhost:7007",
      threshold: 93,
      registryPath: ".mimicry/registry.json",
      cacheDir: ".cache/custom",
      comparisonMode: "strict-size",
      strictCache: true,
      screenshotTimeoutMs: 12000,
      settleDelayMs: 500,
      viewport: undefined
    });
  });

  it("loads FIGMA_TOKEN from .env before resolving config", async () => {
    const cwd = await fs.mkdtemp(path.join(os.tmpdir(), "mimicry-env-"));
    const envPath = path.join(cwd, ".env");
    const originalToken = process.env.FIGMA_TOKEN;

    delete process.env.FIGMA_TOKEN;
    await fs.writeFile(envPath, "FIGMA_TOKEN=test-env-token\n");

    await expect(loadConfig({ cwd })).resolves.toEqual(defaultConfig);
    expect(process.env.FIGMA_TOKEN).toBe("test-env-token");

    if (originalToken === undefined) {
      delete process.env.FIGMA_TOKEN;
    } else {
      process.env.FIGMA_TOKEN = originalToken;
    }
  });

  it("resolves threshold in cli, story, file, default order", async () => {
    expect(resolveThreshold({})).toBe(98);
    expect(resolveThreshold({ config: { threshold: 95 } })).toBe(95);
    expect(
      resolveThreshold({
        config: { threshold: 95 },
        story: { threshold: 92 }
      })
    ).toBe(92);
    expect(
      resolveThreshold({
        cliThreshold: 90,
        config: { threshold: 95 },
        story: { threshold: 92 }
      })
    ).toBe(90);
  });
});
