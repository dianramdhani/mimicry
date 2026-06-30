import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { createJiti } from "jiti";

import type { MimicryConfig } from "../types/index.js";

export interface StoryMimicryConfig {
  threshold?: number;
}

export interface LoadConfigOptions {
  cwd?: string;
  configPath?: string;
  overrides?: Partial<MimicryConfig>;
}

export interface ResolvedMimicryConfig extends Omit<
  Required<MimicryConfig>,
  "viewport"
> {
  viewport?: MimicryConfig["viewport"];
}

export const defaultConfig = {
  storybookUrl: "http://localhost:6006",
  threshold: 98,
  registryPath: ".mimicry/registry.json",
  cacheDir: ".mimicry/cache",
  comparisonMode: "strict-size",
  strictCache: false,
  screenshotTimeoutMs: 10000,
  settleDelayMs: 300,
  viewport: undefined
} satisfies ResolvedMimicryConfig;

const configCandidates = [
  "mimicry.config.ts",
  "mimicry.config.mts",
  "mimicry.config.js",
  "mimicry.config.mjs",
  "mimicry.config.cjs"
];

function parseDotEnv(content: string) {
  const parsed: Record<string, string> = {};

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const equalsIndex = trimmed.indexOf("=");
    if (equalsIndex <= 0) {
      continue;
    }

    const key = trimmed.slice(0, equalsIndex).trim();
    let value = trimmed.slice(equalsIndex + 1).trim();

    if (!key) {
      continue;
    }

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    parsed[key] = value;
  }

  return parsed;
}

async function loadDotEnv(cwd: string) {
  const envPath = path.join(cwd, ".env");
  try {
    const content = await fs.readFile(envPath, "utf8");
    const parsed = parseDotEnv(content);

    for (const [key, value] of Object.entries(parsed)) {
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch {
    return;
  }
}

export async function resolveConfigPath(options: LoadConfigOptions = {}) {
  const cwd = options.cwd ?? process.cwd();

  if (options.configPath) {
    const explicitPath = path.resolve(cwd, options.configPath);
    await fs.access(explicitPath);
    return explicitPath;
  }

  for (const candidate of configCandidates) {
    const candidatePath = path.join(cwd, candidate);
    try {
      await fs.access(candidatePath);
      return candidatePath;
    } catch {
      continue;
    }
  }

  return undefined;
}

async function readUserConfig(configPath: string) {
  const jiti = createJiti(pathToFileURL(configPath).href, {
    interopDefault: true,
    moduleCache: false
  });

  const loaded = await jiti.import<MimicryConfig>(configPath, {
    default: true
  });
  return loaded ?? {};
}

export async function loadConfig(
  options: LoadConfigOptions = {}
): Promise<ResolvedMimicryConfig> {
  const cwd = options.cwd ?? process.cwd();
  await loadDotEnv(cwd);
  const configPath = await resolveConfigPath(options);
  const fileConfig = configPath ? await readUserConfig(configPath) : {};

  return {
    ...defaultConfig,
    ...fileConfig,
    ...options.overrides
  } satisfies ResolvedMimicryConfig;
}

export function resolveThreshold(input: {
  cliThreshold?: number;
  story?: StoryMimicryConfig;
  config?: MimicryConfig;
}) {
  return (
    input.cliThreshold ??
    input.story?.threshold ??
    input.config?.threshold ??
    defaultConfig.threshold
  );
}
