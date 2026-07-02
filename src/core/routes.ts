import fs from "node:fs/promises";
import path from "node:path";

import type { CacheService } from "./cache.js";
import { resolveSafeAssetPath } from "./cache.js";
import type { CompareService } from "./compare.js";
import type { ResolvedMimicryConfig } from "./config.js";
import { MimicryError, normalizeError } from "./errors.js";
import type { RegistryService } from "./registry.js";
import type { SyncService } from "./sync.js";

export interface MimicryRequestContext {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

export interface MimicryResponseLike {
  status(code: number): MimicryResponseLike;
  json(payload: unknown): void;
  end?(payload?: unknown): void;
}

export interface MimicryEndpointHandlers {
  getStatus(
    query?: Record<string, string | string[] | undefined>
  ): Promise<unknown>;
  postLink(input: unknown): Promise<unknown>;
  postSync(input: unknown): Promise<unknown>;
  postCompare(input: unknown): Promise<unknown>;
  getAsset(
    query: Record<string, string | string[] | undefined>
  ): Promise<unknown>;
  getRegistry(): Promise<unknown>;
}

export interface CreateEndpointHandlersOptions {
  cacheService: CacheService;
  compareService: CompareService;
  registryService: RegistryService;
  syncService: SyncService;
  config: ResolvedMimicryConfig;
  projectRoot: string;
}

function getSingleQueryValue(
  value: string | string[] | undefined
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function toErrorResponse(error: unknown) {
  const normalized = normalizeError(error);
  return {
    ok: false,
    error: normalized
  };
}

function assertObject(
  value: unknown,
  message: string
): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new MimicryError("INVALID_ARGUMENT", message);
  }
  return value as Record<string, unknown>;
}

function assertString(value: unknown, field: string, message?: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new MimicryError(
      "INVALID_ARGUMENT",
      message ?? `Field "${field}" must be a non-empty string`
    );
  }
  return value;
}

function assertOptionalNumber(
  value: unknown,
  field: string
): number | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const numberValue = Number(value);
  if (Number.isNaN(numberValue)) {
    throw new MimicryError(
      "INVALID_ARGUMENT",
      `Field "${field}" must be a number`
    );
  }
  return numberValue;
}

function assertOptionalBoolean(
  value: unknown,
  field: string
): boolean | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (typeof value === "boolean") {
    return value;
  }
  if (value === "true") return true;
  if (value === "false") return false;
  throw new MimicryError(
    "INVALID_ARGUMENT",
    `Field "${field}" must be a boolean`
  );
}

export async function createMimicryEndpointHandlers({
  cacheService,
  compareService,
  registryService,
  syncService,
  config,
  projectRoot
}: CreateEndpointHandlersOptions): Promise<MimicryEndpointHandlers> {
  return {
    async getStatus(query?: Record<string, string | string[] | undefined>) {
      const registry = await registryService.read();
      const stories = Object.values(registry.stories);
      const missingCache = await Promise.all(
        stories.map(async (story) => {
          const absolutePath = cacheService.getFigmaImagePath(story.storyId);
          const exists = await fs
            .access(absolutePath)
            .then(() => true)
            .catch(() => false);
          return exists ? undefined : story.storyId;
        })
      );

      const storyId = query ? getSingleQueryValue(query.storyId) : undefined;
      const compareResult = storyId
        ? await compareService.getCachedCompare(storyId)
        : undefined;

      return {
        ok: true,
        data: {
          ok: true,
          registryPath: config.registryPath,
          cacheDir: config.cacheDir,
          storyCount: stories.length,
          missingCache: missingCache.filter((storyId): storyId is string =>
            Boolean(storyId)
          ),
          compareResult
        }
      };
    },

    async postLink(input: unknown) {
      try {
        const body = assertObject(input, "Request body must be an object");
        const storyId = assertString(body.storyId, "storyId");
        const figmaUrl = assertString(body.figmaUrl, "figmaUrl");
        const force = assertOptionalBoolean(body.force, "force") ?? false;
        const sync = assertOptionalBoolean(body.sync, "sync") ?? false;

        const mapping = await registryService.linkStory({
          storyId,
          figmaUrl,
          force
        });

        let synced = false;
        if (sync) {
          await syncService.syncStory(storyId);
          synced = true;
        }

        return {
          ok: true,
          data: {
            ok: true,
            mapping,
            synced
          }
        };
      } catch (error) {
        return toErrorResponse(error);
      }
    },

    async postSync(input: unknown) {
      try {
        const body = assertObject(input, "Request body must be an object");
        const storyId =
          typeof body.storyId === "string" ? body.storyId : undefined;
        const all = assertOptionalBoolean(body.all, "all") ?? false;

        if (!storyId && !all) {
          throw new MimicryError(
            "INVALID_ARGUMENT",
            "Provide either storyId or all"
          );
        }

        const data = all
          ? await syncService.syncAll()
          : [
              {
                storyId: storyId as string,
                status: "synced",
                mapping: await syncService.syncStory(storyId as string)
              }
            ];

        return {
          ok: true,
          data: {
            ok: true,
            results: data
          }
        };
      } catch (error) {
        return toErrorResponse(error);
      }
    },

    async postCompare(input: unknown) {
      try {
        const body = assertObject(input, "Request body must be an object");
        const storyId =
          typeof body.storyId === "string" ? body.storyId : undefined;
        const all = assertOptionalBoolean(body.all, "all") ?? false;
        const threshold = assertOptionalNumber(body.threshold, "threshold");
        const storybookUrl =
          typeof body.storybookUrl === "string"
            ? body.storybookUrl
            : config.storybookUrl;

        if (!storyId && !all) {
          throw new MimicryError(
            "INVALID_ARGUMENT",
            "Provide either storyId or all"
          );
        }

        if (storyId && threshold !== undefined) {
          await registryService.updateStory(storyId, { threshold });
        }

        const result = all
          ? await compareService.compareAll({ threshold, storybookUrl })
          : await compareService.compareStory(storyId as string, {
              threshold,
              storybookUrl
            });

        if (
          !all &&
          "status" in result &&
          result.status === "error" &&
          typeof result.error === "string" &&
          result.error.includes("Storybook is not reachable")
        ) {
          return {
            ok: false,
            error: {
              code: "STORYBOOK_NOT_REACHABLE",
              message: `Storybook is not reachable at ${storybookUrl}. Please verify the server before comparing.`
            }
          };
        }

        return {
          ok: true,
          data: {
            ok: true,
            result,
            storybookUrl
          }
        };
      } catch (error) {
        return toErrorResponse(error);
      }
    },

    async getAsset(query: Record<string, string | string[] | undefined>) {
      try {
        const requestedPath = getSingleQueryValue(query.path);
        if (!requestedPath) {
          throw new MimicryError(
            "INVALID_ARGUMENT",
            'Query parameter "path" is required'
          );
        }
        const absCache = path.resolve(projectRoot, config.cacheDir);
        // figmaImagePath in registry is relative to projectRoot (e.g. ".mimicry/cache/story/figma.png")
        // resolveSafeAssetPath expects path relative to cacheDir (e.g. "story/figma.png")
        // Strip the cacheDir prefix when present so both formats are accepted.
        const normalizedCacheDir = path.normalize(config.cacheDir + path.sep);
        const normalizedRequested = path.normalize(requestedPath);
        const normalizedPath = normalizedRequested.startsWith(
          normalizedCacheDir
        )
          ? normalizedRequested.slice(normalizedCacheDir.length)
          : normalizedRequested;
        const safePath = resolveSafeAssetPath(absCache, normalizedPath);
        const content = await fs.readFile(safePath);
        return {
          ok: true,
          data: {
            ok: true,
            path: requestedPath,
            contentBase64: content.toString("base64")
          }
        };
      } catch (error) {
        return toErrorResponse(error);
      }
    },

    async getRegistry() {
      try {
        const registry = await registryService.read();
        return {
          ok: true,
          data: {
            ok: true,
            registry
          }
        };
      } catch (error) {
        return toErrorResponse(error);
      }
    }
  };
}
