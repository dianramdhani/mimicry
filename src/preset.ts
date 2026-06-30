import path from "node:path";

import { loadConfig } from "./core/config.js";
import { MimicryError } from "./core/errors.js";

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
  apply(server: MimicryMiddlewareAdapter): void;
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
  ): Promise<Record<string, unknown>>;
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

function createRequestHandlerLabel(route: MimicryRouteDefinition) {
  return `mimicry:${route.method.toLowerCase()}:${route.path}`;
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

  return {
    projectRoot: path.resolve(projectRoot),
    framework,
    storybookVersion,
    routes,
    config,
    apply(server: MimicryMiddlewareAdapter) {
      for (const route of routes) {
        const handler = createRequestHandlerLabel(route);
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
    mimicry: {
      ...existingMimicry,
      projectRoot: middleware.projectRoot,
      storybookVersion: middleware.storybookVersion
    }
  };
}

export async function webpackFinal(
  config: Record<string, unknown>,
  options: MimicryPresetOptions = {}
) {
  const middleware = await registerMimicryMiddleware({
    ...options,
    framework: "webpack"
  });
  const existingMimicry =
    typeof config.mimicry === "object" && config.mimicry !== null
      ? (config.mimicry as Record<string, unknown>)
      : {};

  return {
    ...config,
    mimicry: {
      ...existingMimicry,
      projectRoot: middleware.projectRoot,
      storybookVersion: middleware.storybookVersion
    }
  };
}

export async function createMimicryPreset(
  options: MimicryPresetOptions = {}
): Promise<MimicryPreset> {
  const middleware = await registerMimicryMiddleware(options);

  return {
    addons: [],
    features: {
      buildStoriesJson: true
    },
    viteFinal,
    webpackFinal,
    middleware
  };
}
