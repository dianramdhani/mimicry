import path from "node:path";

import { CacheService } from "./core/cache.js";
import { CompareService } from "./core/compare.js";
import { loadConfig } from "./core/config.js";
import { MimicryError } from "./core/errors.js";
import { FigmaClient } from "./core/figma.js";
import { RegistryService } from "./core/registry.js";
import { createMimicryEndpointHandlers } from "./core/routes.js";
import { ScreenshotService } from "./core/screenshot.js";
import { SyncService } from "./core/sync.js";

type EntryList = string[];

export interface MimicryPresetOptions {
  projectRoot?: string;
  framework?: "vite" | "webpack";
  storybookVersion?: 7 | 8;
}

export interface MimicryRouteDefinition {
  method: "GET" | "POST";
  path: string;
}

export interface MimicryMiddlewareAdapter {
  use(path: string, handler: unknown): void;
  get(path: string, handler: unknown): void;
  post(path: string, handler: unknown): void;
}

export interface MimicryMiddlewareRegistration {
  projectRoot: string;
  framework: "vite" | "webpack";
  storybookVersion: 7 | 8;
  routes: MimicryRouteDefinition[];
  config: Awaited<ReturnType<typeof loadConfig>>;
  apply(server: MimicryMiddlewareAdapter): Promise<void>;
}

export interface MimicryPreset {
  addons: string[];
  features: { buildStoriesJson: true };
  viteFinal(
    config: Record<string, unknown>,
    options?: MimicryPresetOptions
  ): Promise<Record<string, unknown>>;
  webpackFinal(
    config: Record<string, unknown>,
    options?: MimicryPresetOptions
  ): Promise<Record<string, unknown> | void>;
  middleware: MimicryMiddlewareRegistration;
}

const managerEntry = "storybook-addon-mimicry/manager";
const previewEntry = "storybook-addon-mimicry/preview";

function createRouteDefinitions(): MimicryRouteDefinition[] {
  return [
    { method: "GET", path: "/mimicry/status" },
    { method: "POST", path: "/mimicry/link" },
    { method: "POST", path: "/mimicry/sync" },
    { method: "POST", path: "/mimicry/compare" },
    { method: "GET", path: "/mimicry/asset" },
    { method: "GET", path: "/mimicry/registry" }
  ];
}

function createMimicryVitePlugin(
  middleware: MimicryMiddlewareRegistration
): Record<string, unknown> {
  return {
    name: "storybook-addon-mimicry:middleware",
    configureServer(server: MimicryMiddlewareAdapter) {
      return applyMimicryViteMiddleware(server, middleware);
    }
  };
}

export async function applyMimicryViteMiddleware(
  server: MimicryMiddlewareAdapter,
  middleware: MimicryMiddlewareRegistration
) {
  await middleware.apply(server);
}

export async function managerEntries(
  entries: EntryList = []
): Promise<EntryList> {
  return [...entries, managerEntry];
}

export async function previewAnnotations(
  entries: EntryList = []
): Promise<EntryList> {
  return [...entries, previewEntry];
}

export async function registerMimicryMiddleware(
  options: MimicryPresetOptions = {}
): Promise<MimicryMiddlewareRegistration> {
  const projectRoot = options.projectRoot ?? process.cwd();
  const framework = options.framework ?? "vite";
  const storybookVersion = options.storybookVersion ?? 8;

  if (storybookVersion !== 7 && storybookVersion !== 8) {
    throw new MimicryError(
      "INVALID_ARGUMENT",
      "Unsupported Storybook version. Only 7 and 8 are supported by the MVP."
    );
  }

  const config = await loadConfig({ cwd: projectRoot });
  const routes = createRouteDefinitions();
  const resolvedProjectRoot = path.resolve(projectRoot);
  const cacheService = new CacheService(
    path.resolve(resolvedProjectRoot, config.cacheDir)
  );
  const registryService = new RegistryService(
    path.resolve(resolvedProjectRoot, config.registryPath)
  );
  const screenshotService = new ScreenshotService(cacheService, {
    storybookUrl: config.storybookUrl,
    screenshotTimeoutMs: config.screenshotTimeoutMs,
    settleDelayMs: config.settleDelayMs,
    viewport: config.viewport
  });
  const compareService = new CompareService(
    registryService,
    cacheService,
    screenshotService,
    config
  );
  const figmaClient = {
    async getNodeMetadata(fileKey: string, nodeId: string) {
      return new FigmaClient().getNodeMetadata(fileKey, nodeId);
    },
    async getNodeImage(fileKey: string, nodeId: string) {
      return new FigmaClient().getNodeImage(fileKey, nodeId);
    }
  };
  const syncService = new SyncService(
    registryService,
    cacheService,
    figmaClient
  );
  const handlers = await createMimicryEndpointHandlers({
    cacheService,
    compareService,
    registryService,
    syncService,
    config,
    projectRoot: resolvedProjectRoot
  });

  return {
    projectRoot: resolvedProjectRoot,
    framework,
    storybookVersion,
    routes,
    config,
    async apply(server: MimicryMiddlewareAdapter) {
      for (const route of routes) {
        const handler =
          route.method === "GET"
            ? route.path === "/mimicry/status"
              ? handlers.getStatus
              : route.path === "/mimicry/asset"
                ? handlers.getAsset
                : handlers.getRegistry
            : route.path === "/mimicry/link"
              ? handlers.postLink
              : route.path === "/mimicry/sync"
                ? handlers.postSync
                : handlers.postCompare;
        if (route.method === "GET") {
          server.get(route.path, handler);
        } else {
          server.post(route.path, handler);
        }
      }
    }
  };
}

export async function viteFinal(
  config: Record<string, unknown>,
  options: MimicryPresetOptions = {}
) {
  const middleware = await registerMimicryMiddleware({
    ...options,
    framework: "vite"
  });
  const existingMimicry =
    typeof config.mimicry === "object" && config.mimicry !== null
      ? (config.mimicry as Record<string, unknown>)
      : {};

  return {
    ...config,
    plugins: [
      ...(Array.isArray(config.plugins) ? config.plugins : []),
      createMimicryVitePlugin(middleware)
    ],
    mimicry: {
      ...existingMimicry,
      projectRoot: middleware.projectRoot,
      storybookVersion: middleware.storybookVersion
    }
  };
}

export async function webpackFinal(
  _config: Record<string, unknown>,
  _options: MimicryPresetOptions = {}
) {
  void _config;
  void _options;
  throw new MimicryError(
    "INVALID_ARGUMENT",
    "Webpack Storybook support is not enabled in the MVP. Use the Vite builder for middleware registration."
  );
}

export async function createMimicryPreset(
  options: MimicryPresetOptions = {}
): Promise<MimicryPreset> {
  const middleware = await registerMimicryMiddleware(options);

  return {
    addons: [managerEntry, previewEntry],
    features: {
      buildStoriesJson: true
    },
    viteFinal,
    webpackFinal,
    middleware
  };
}
