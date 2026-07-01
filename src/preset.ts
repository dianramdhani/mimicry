import type { IncomingMessage, ServerResponse } from "node:http";
import { createRequire } from "node:module";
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
type MimicryRouteHandler = (input?: unknown) => Promise<unknown> | unknown;
type NextFunction = () => void;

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

export interface MimicryViteServer {
  middlewares: {
    use(
      path: string,
      handler: (
        req: IncomingMessage,
        res: ServerResponse,
        next: NextFunction
      ) => Promise<void> | void
    ): void;
  };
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

const managerEntry =
  typeof __dirname !== "undefined"
    ? path.resolve(__dirname, "./manager.js")
    : createRequire(import.meta.url).resolve("./manager.js");

const previewEntry =
  typeof __dirname !== "undefined"
    ? path.resolve(__dirname, "./preview.js")
    : createRequire(import.meta.url).resolve("./preview.js");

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
    configureServer(server: MimicryViteServer) {
      return applyMimicryViteMiddleware(server, middleware);
    }
  };
}

export async function applyMimicryViteMiddleware(
  server: MimicryViteServer,
  middleware: MimicryMiddlewareRegistration
) {
  await middleware.apply(createViteMiddlewareAdapter(server));
}

function createViteMiddlewareAdapter(
  server: MimicryViteServer
): MimicryMiddlewareAdapter {
  return {
    use(path, handler) {
      server.middlewares.use(
        path,
        createViteRouteHandler(undefined, handler as MimicryRouteHandler)
      );
    },
    get(path, handler) {
      server.middlewares.use(
        path,
        createViteRouteHandler("GET", handler as MimicryRouteHandler)
      );
    },
    post(path, handler) {
      server.middlewares.use(
        path,
        createViteRouteHandler("POST", handler as MimicryRouteHandler)
      );
    }
  };
}

function createViteRouteHandler(
  method: MimicryRouteDefinition["method"] | undefined,
  handler: MimicryRouteHandler
) {
  return async (
    req: IncomingMessage,
    res: ServerResponse,
    next: NextFunction
  ) => {
    if (method && req.method !== method && req.method !== "OPTIONS") {
      next();
      return;
    }

    setJsonHeaders(res);

    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }

    try {
      const input =
        method === "POST"
          ? await readJsonBody(req)
          : parseRequestQuery(req.url ?? "");
      const result = await handler(input);
      writeJsonResponse(res, result);
    } catch (error) {
      writeJsonResponse(res, toViteErrorResponse(error));
    }
  };
}

function setJsonHeaders(res: ServerResponse) {
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-methods", "GET,POST,OPTIONS");
  res.setHeader("access-control-allow-headers", "content-type");
}

function parseRequestQuery(url: string) {
  const searchParams = new URL(url, "http://localhost").searchParams;
  const query: Record<string, string | string[]> = {};

  for (const [key, value] of searchParams.entries()) {
    const existing = query[key];
    if (Array.isArray(existing)) {
      existing.push(value);
    } else if (existing !== undefined) {
      query[key] = [existing, value];
    } else {
      query[key] = value;
    }
  }

  return query;
}

async function readJsonBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];

  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  const body = Buffer.concat(chunks).toString("utf8").trim();
  return body ? JSON.parse(body) : {};
}

function writeJsonResponse(res: ServerResponse, result: unknown) {
  const statusCode =
    typeof result === "object" &&
    result !== null &&
    "ok" in result &&
    result.ok === false
      ? 400
      : 200;

  res.statusCode = statusCode;
  res.end(JSON.stringify(result));
}

function toViteErrorResponse(error: unknown) {
  return {
    ok: false,
    error: {
      code: error instanceof SyntaxError ? "INVALID_ARGUMENT" : "UNKNOWN_ERROR",
      message:
        error instanceof SyntaxError
          ? "Request body must be valid JSON"
          : "Unexpected middleware error"
    }
  };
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

  const existingServer =
    typeof config.server === "object" && config.server !== null
      ? (config.server as Record<string, unknown>)
      : {};
  const existingWatch =
    typeof existingServer.watch === "object" && existingServer.watch !== null
      ? (existingServer.watch as Record<string, unknown>)
      : {};
  const existingIgnored = Array.isArray(existingWatch.ignored)
    ? existingWatch.ignored
    : existingWatch.ignored !== undefined
      ? [existingWatch.ignored]
      : [];

  return {
    ...config,
    server: {
      ...existingServer,
      watch: {
        ...existingWatch,
        ignored: [...existingIgnored, "**/.mimicry/**"]
      }
    },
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
