import fs from "node:fs/promises";

import type {
  DoctorCheck,
  DoctorInput,
  DoctorResult,
  DoctorStoryCheck
} from "../types/index.js";
import { CacheService } from "./cache.js";
import { MimicryError } from "./errors.js";
import { RegistryService } from "./registry.js";

export interface DoctorServiceOptions {
  registryPath: string;
  cacheDir: string;
  strictCache?: boolean;
}

export class DoctorService {
  constructor(private readonly options: DoctorServiceOptions) {}

  async run(input: DoctorInput = {}): Promise<DoctorResult> {
    const checks: DoctorCheck[] = [];
    const storyChecks: DoctorStoryCheck[] = [];

    const registryExists = await this.exists(this.options.registryPath);
    checks.push({
      name: "registry",
      ok: registryExists,
      message: registryExists
        ? "Registry exists."
        : `Registry not found at ${this.options.registryPath}.`
    });

    const tokenPresent = Boolean(process.env.FIGMA_TOKEN);
    checks.push({
      name: "figma-token",
      ok: tokenPresent,
      message: tokenPresent
        ? "FIGMA_TOKEN is present."
        : "FIGMA_TOKEN is missing."
    });

    const registryService = new RegistryService(this.options.registryPath);
    const cacheService = new CacheService(this.options.cacheDir);

    if (registryExists) {
      const registry = await registryService.read();
      const stories = input.storyId
        ? [registry.stories[input.storyId]].filter(Boolean)
        : Object.values(registry.stories);

      for (const story of stories) {
        const storyChecksForStory: DoctorCheck[] = [];

        const hasCache = await cacheService.hasFigmaImage(story.storyId);
        storyChecksForStory.push({
          name: "missing-cache",
          ok: hasCache,
          message: hasCache
            ? "Figma cache exists."
            : `Missing Figma cache for story "${story.storyId}".`
        });

        if (this.options.strictCache || input.checkFigma) {
          try {
            await cacheService.validateStrictCache(story);
            storyChecksForStory.push({
              name: "strict-cache",
              ok: true,
              message: "Strict cache validation passed."
            });
          } catch (error) {
            const message =
              error instanceof Error ? error.message : String(error);
            storyChecksForStory.push({
              name: "strict-cache",
              ok: false,
              message
            });
          }
        }

        if (input.checkFigma) {
          storyChecksForStory.push({
            name: "figma-api",
            ok: tokenPresent,
            message: tokenPresent
              ? "FIGMA_TOKEN is available for Figma API checks."
              : "FIGMA_TOKEN is required for Figma API checks."
          });
        }

        storyChecks.push({
          storyId: story.storyId,
          checks: storyChecksForStory,
          ok: storyChecksForStory.every((check) => check.ok)
        });
      }
    }

    const ok =
      checks.every((check) => check.ok) &&
      storyChecks.every((story) => story.ok);

    return {
      ok,
      checks,
      storyChecks,
      summary: ok ? "Doctor passed." : "Doctor found one or more issues."
    };
  }

  private async exists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }
}

export function assertDoctorInput(input: DoctorInput) {
  if (input.storyId !== undefined && typeof input.storyId !== "string") {
    throw new MimicryError("INVALID_ARGUMENT", "Invalid storyId.");
  }
}
