import path from "node:path";

import { loadConfig } from "./core/config.js";
import { MimicryError } from "./core/errors.js";

type EntryList = string[];

export interface MimicryPresetOptions {
  projectRoot?: string;
  framework?: "vite" | "webpack";
  storybookVersion?: 7 | 8;
}

export interface MimicryMiddlewareRegistration {
  projectRoot: string;
  framework: "vite" | "webpack";
  storybookVersion: 7 | 8;
  endpoints: Array<{
    method: "GET" | "POST";
    path: string;
  }>;
  config: Awaited<ReturnType<typeof loadConfig>>;
}

const managerEntry = "storybook-addon-mimicry/manager";
const previewEntry = "storybook-addon-mimicry/preview";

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

  return {
    projectRoot: path.resolve(projectRoot),
    framework,
    storybookVersion,
    endpoints: [
      { method: "GET", path: "/mimicry/status" },
      { method: "POST", path: "/mimicry/link" },
      { method: "POST", path: "/mimicry/sync" },
      { method: "POST", path: "/mimicry/compare" },
      { method: "GET", path: "/mimicry/asset" },
      { method: "GET", path: "/mimicry/registry" }
    ],
    config
  };
}

export async function createMimicryPreset(
  options: MimicryPresetOptions = {}
): Promise<{
  addons: string[];
  features: { buildStoriesJson?: boolean };
  middleware: MimicryMiddlewareRegistration;
}> {
  const middleware = await registerMimicryMiddleware(options);

  return {
    addons: [],
    features: {
      buildStoriesJson: true
    },
    middleware
  };
}
