// ponytail: Keep CLI foundation simple, relying on commander's exitOverride for predictable errors.
import fs from "node:fs/promises";
import path from "node:path";

import { Command } from "commander";

import { CacheService } from "./core/cache.js";
import { CompareService } from "./core/compare.js";
import { loadConfig } from "./core/config.js";
import { DoctorService } from "./core/doctor.js";
import { MimicryError } from "./core/errors.js";
import { FigmaClient } from "./core/figma.js";
import { RegistryService } from "./core/registry.js";
import { ScreenshotService } from "./core/screenshot.js";
import { SyncService } from "./core/sync.js";
import type {
  CliOutput,
  CompareAllResult,
  CompareResult
} from "./types/index.js";

function getDefaultRegistryPath() {
  return path.resolve(process.cwd(), ".mimicry/registry.json");
}

function getDefaultCacheDir() {
  return path.resolve(process.cwd(), ".mimicry/cache");
}

export function getExitCode(error: unknown): number {
  if (error && typeof error === "object" && "code" in error) {
    const err = error as { code: string };
    if (err.code.startsWith("commander.")) {
      if (
        [
          "commander.help",
          "commander.helpDisplayed",
          "commander.version"
        ].includes(err.code)
      ) {
        return 0;
      }
      return 2;
    }
  }

  if (error instanceof MimicryError) {
    switch (error.code) {
      case "STORY_NOT_LINKED":
      case "COMPARE_FAILED":
      case "DOCTOR_FAILED":
      case "MISSING_CACHE":
      case "MISSING_CACHE_FILE":
      case "MISSING_CACHE_PATH":
      case "CACHE_HASH_MISMATCH":
      case "CACHE_DIMENSION_MISMATCH":
      case "DIMENSION_MISMATCH":
        return 1;
      case "INVALID_FIGMA_URL":
      case "INVALID_ARGUMENT":
        return 2;
      case "MISSING_FIGMA_TOKEN":
      case "FIGMA_API_ERROR":
      case "STORYBOOK_NOT_REACHABLE":
        return 3;
      default:
        return 4;
    }
  }

  return 4;
}

export function formatError(error: unknown): { code: string; message: string } {
  if (error && typeof error === "object" && "code" in error) {
    const err = error as { code: string; message?: string };
    if (err.code.startsWith("commander.")) {
      return {
        code: "INVALID_ARGUMENT",
        message: err.message || "Invalid CLI arguments"
      };
    }
  }

  if (error instanceof MimicryError) {
    return { code: error.code, message: error.message };
  }
  const message = error instanceof Error ? error.message : String(error);
  return { code: "UNEXPECTED_ERROR", message };
}

function printJson<T>(value: CliOutput<T>) {
  console.log(JSON.stringify(value, null, 2));
}

export function formatCompareSummary(result: CompareResult) {
  const similarityText =
    result.similarity !== undefined ? `${result.similarity}%` : "unknown";
  const thresholdText =
    result.threshold !== undefined ? `${result.threshold}%` : "unknown";
  const statusText = result.status === "passed" ? "passed" : "failed";
  const gapText =
    result.similarity !== undefined && result.threshold !== undefined
      ? `${Math.abs(result.similarity - result.threshold).toFixed(2)}%`
      : "unknown";

  return [
    `Status: ${statusText}`,
    `Similarity: ${similarityText}`,
    `Threshold: ${thresholdText}`,
    `Gap: ${gapText}`
  ].join("\n");
}

async function handleLinkCommand(
  storyId: string,
  figmaUrl: string,
  force: boolean,
  sync: boolean,
  opts: { json?: boolean; quiet?: boolean }
) {
  const registryService = new RegistryService(getDefaultRegistryPath());
  const mapping = await registryService.linkStory({
    storyId,
    figmaUrl,
    force
  });

  let synced = false;
  let result = mapping;

  if (sync) {
    const cacheService = new CacheService(getDefaultCacheDir());
    const figmaClient = new FigmaClient();
    const syncService = new SyncService(
      registryService,
      cacheService,
      figmaClient
    );
    result = await syncService.syncStory(storyId);
    synced = true;
  }

  if (opts.json) {
    printJson({
      ok: true,
      command: "link",
      data: result,
      meta: { synced }
    });
    return;
  }

  if (!opts.quiet) {
    process.stdout.write(
      synced
        ? `Linked story "${storyId}" and synced Figma cache.\n`
        : `Linked story "${storyId}" to Figma.\n`
    );
  }
}

async function handleSyncCommand(
  storyId: string | undefined,
  all: boolean | undefined,
  opts: { json?: boolean; quiet?: boolean }
) {
  if (!storyId && !all) {
    throw new MimicryError(
      "INVALID_ARGUMENT",
      "Sync requires either --story-id <id> or --all."
    );
  }

  if (storyId && all) {
    throw new MimicryError(
      "INVALID_ARGUMENT",
      "Sync accepts only one target: use either --story-id <id> or --all."
    );
  }

  const registryService = new RegistryService(getDefaultRegistryPath());
  const cacheService = new CacheService(getDefaultCacheDir());
  const figmaClient = new FigmaClient();
  const syncService = new SyncService(
    registryService,
    cacheService,
    figmaClient
  );

  if (all) {
    const results = await syncService.syncAll();
    if (opts.json) {
      printJson({
        ok: true,
        command: "sync",
        data: results
      });
      return;
    }

    if (!opts.quiet) {
      process.stdout.write(`Synced ${results.length} stories.\n`);
    }
    return;
  }

  const mapping = await syncService.syncStory(storyId as string);
  if (opts.json) {
    printJson({
      ok: true,
      command: "sync",
      data: mapping
    });
    return;
  }

  if (!opts.quiet) {
    process.stdout.write(`Synced story "${storyId}".\n`);
  }
}

async function handleCompareCommand(
  storyId: string | undefined,
  all: boolean | undefined,
  storybookUrl: string | undefined,
  threshold: number | undefined,
  strictCache: boolean,
  outPath: string | undefined
) {
  if (storyId && all) {
    throw new MimicryError(
      "INVALID_ARGUMENT",
      "Compare accepts only one target: use either --story-id <id> or --all."
    );
  }

  if (!storyId && !all) {
    throw new MimicryError(
      "INVALID_ARGUMENT",
      "Compare requires either --story-id <id> or --all."
    );
  }

  const overrides: {
    storybookUrl?: string;
    threshold?: number;
    strictCache?: boolean;
  } = {};

  if (storybookUrl !== undefined) {
    overrides.storybookUrl = storybookUrl;
  }
  if (threshold !== undefined && !Number.isNaN(threshold)) {
    overrides.threshold = threshold;
  }
  if (strictCache) {
    overrides.strictCache = strictCache;
  }

  const config = await loadConfig({ overrides });

  const registryService = new RegistryService(getDefaultRegistryPath());
  const cacheService = new CacheService(getDefaultCacheDir());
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

  const result = all
    ? await compareService.compareAll({ threshold })
    : await compareService.compareStory(storyId as string, { threshold });

  if (outPath) {
    await fs.writeFile(outPath, JSON.stringify(result, null, 2), "utf-8");
  }

  if (all) {
    const allResult = result as CompareAllResult;
    const isPassing =
      allResult.failed === 0 &&
      allResult.errors === 0 &&
      allResult.missingCache === 0;

    return {
      ok: isPassing,
      payload: allResult,
      failureMessage: isPassing
        ? undefined
        : `Compare failed: ${allResult.failed} failed, ${allResult.errors} errors, ${allResult.missingCache} missing cache.`
    };
  }

  const singleResult = result as CompareResult;
  const isPassing = singleResult.status === "passed";
  const compareSummary = formatCompareSummary(singleResult);

  return {
    ok: isPassing,
    payload: singleResult,
    failureMessage: isPassing
      ? undefined
      : singleResult.error
        ? `${singleResult.error}\n${compareSummary}`
        : `Compare failed.\n${compareSummary}`
  };
}

async function handleDoctorCommand(
  storyId: string | undefined,
  checkFigma: boolean,
  opts: { json?: boolean; quiet?: boolean }
) {
  const config = await loadConfig();
  const doctorService = new DoctorService({
    registryPath: path.resolve(process.cwd(), config.registryPath),
    cacheDir: path.resolve(process.cwd(), config.cacheDir),
    strictCache: config.strictCache
  });

  const result = await doctorService.run({
    storyId,
    checkFigma,
    json: opts.json,
    debug: false
  });

  if (opts.json) {
    printJson({
      ok: result.ok,
      command: "doctor",
      data: result
    });
  } else if (!opts.quiet) {
    process.stdout.write(`${result.summary}\n`);
  }

  if (!result.ok) {
    throw new MimicryError("DOCTOR_FAILED", result.summary);
  }
}

async function handleCleanCommand(
  storyId: string | undefined,
  all: boolean | undefined,
  opts: { json?: boolean; quiet?: boolean }
) {
  if (!storyId && !all) {
    throw new MimicryError(
      "INVALID_ARGUMENT",
      "Clean requires either --story-id <id> or --all."
    );
  }

  if (storyId && all) {
    throw new MimicryError(
      "INVALID_ARGUMENT",
      "Clean accepts only one target: use either --story-id <id> or --all."
    );
  }

  const cacheService = new CacheService(getDefaultCacheDir());
  const deletedPaths: string[] = [];

  if (all) {
    const cacheDir = getDefaultCacheDir();
    const cacheExists = await fs
      .access(cacheDir)
      .then(() => true)
      .catch(() => false);

    if (cacheExists) {
      deletedPaths.push(cacheDir);
      await cacheService.cleanAll();
    }
  } else {
    const storyDir = cacheService.getStoryCacheDir(storyId as string);
    const storyExists = await fs
      .access(storyDir)
      .then(() => true)
      .catch(() => false);

    if (storyExists) {
      deletedPaths.push(storyDir);
      await cacheService.cleanStory(storyId as string);
    }
  }

  if (opts.json) {
    printJson({
      ok: true,
      command: "clean",
      data: { deletedPaths }
    });
    return;
  }

  if (!opts.quiet) {
    process.stdout.write(
      deletedPaths.length
        ? `Cleaned ${deletedPaths.length} cache path(s).\n`
        : "No cache paths were deleted.\n"
    );
  }
}

export async function runCli(argv: string[] = []): Promise<number> {
  const program = new Command();

  program
    .name("mimicry")
    .description("Cache-first Storybook addon and CLI for Figma comparison")
    .version("0.1.0")
    .option("--config <path>", "path to mimicry config file")
    .option("--json", "output in JSON format", false)
    .option("--quiet", "suppress all console output", false)
    .option("--debug", "enable stack traces on error", false)
    .exitOverride();

  program.configureOutput({
    writeOut: (str: string) => {
      const opts = program.opts();
      if (!opts.quiet && !opts.json) {
        process.stdout.write(str);
      }
    },
    writeErr: (str: string) => {
      const opts = program.opts();
      if (!opts.quiet && !opts.json) {
        process.stderr.write(str);
      }
    }
  });

  program
    .command("link")
    .description("Link a Storybook story to a Figma node")
    .requiredOption("--story-id <id>", "story id to link")
    .requiredOption("--figma-url <url>", "Figma file or design URL")
    .option("--force", "overwrite existing mapping", false)
    .option("--sync", "sync the linked story immediately", false)
    .action(async (options) => {
      const opts = program.opts();
      await handleLinkCommand(
        options.storyId,
        options.figmaUrl,
        options.force,
        options.sync,
        opts
      );
    });

  program
    .command("sync")
    .description("Sync linked Figma cache for a story or all stories")
    .option("--story-id <id>", "story id to sync")
    .option("--all", "sync all linked stories", false)
    .action(async (options) => {
      const opts = program.opts();
      await handleSyncCommand(options.storyId, options.all, opts);
    });

  program
    .command("compare")
    .description("Compare Storybook render against linked Figma cache")
    .option("--story-id <id>", "story id to compare")
    .option("--all", "compare all linked stories", false)
    .option("--storybook-url <url>", "override Storybook URL")
    .option("--threshold <number>", "override similarity threshold", (value) =>
      Number(value)
    )
    .option("--strict-cache", "enable strict cache validation", false)
    .option("--figma-url <url>", "not allowed for compare")
    .option("--out <path>", "write JSON result to file")
    .action(async (options) => {
      const opts = program.opts();
      if (options.figmaUrl) {
        throw new MimicryError(
          "INVALID_ARGUMENT",
          "Compare does not accept --figma-url."
        );
      }
      const result = await handleCompareCommand(
        options.storyId,
        options.all,
        options.storybookUrl,
        options.threshold,
        options.strictCache,
        options.out
      );

      if (opts.json) {
        printJson({
          ok: result.ok,
          command: "compare",
          data: result.payload
        });
      } else if (!opts.quiet) {
        process.stdout.write(
          options.all
            ? `Compared ${(result.payload as CompareAllResult).total} stories.\n`
            : `Compared story "${options.storyId}".\n${formatCompareSummary(
                result.payload as CompareResult
              )}\n`
        );
      }

      if (!result.ok) {
        throw new MimicryError(
          "COMPARE_FAILED",
          result.failureMessage || "Compare failed."
        );
      }
    });

  program
    .command("doctor")
    .description("Check local Mimicry setup health")
    .option("--story-id <id>", "story id to inspect")
    .option("--check-figma", "include Figma API readiness checks", false)
    .action(async (options) => {
      const opts = program.opts();
      await handleDoctorCommand(options.storyId, options.checkFigma, opts);
    });

  program
    .command("clean")
    .description("Clean story cache or all cache")
    .option("--story-id <id>", "story id cache to clean")
    .option("--all", "clean all cache", false)
    .action(async (options) => {
      const opts = program.opts();
      await handleCleanCommand(options.storyId, options.all, opts);
    });

  try {
    const fullArgv = ["node", "mimicry", ...argv];
    await program.parseAsync(fullArgv);
    return 0;
  } catch (error) {
    const opts = program.opts();
    const exitCode = getExitCode(error);

    if (error && typeof error === "object" && "code" in error) {
      const err = error as { code: string };
      if (
        err.code === "commander.help" ||
        err.code === "commander.helpDisplayed" ||
        err.code === "commander.version"
      ) {
        return 0;
      }
    }

    if (opts.json) {
      const shouldPrintJsonError = !(
        error instanceof MimicryError &&
        (error.code === "COMPARE_FAILED" || error.code === "DOCTOR_FAILED")
      );

      if (shouldPrintJsonError) {
        const formatted = formatError(error);
        const output: CliOutput<null> = {
          ok: false,
          command: argv[0] || "unknown",
          error: formatted
        };
        console.log(JSON.stringify(output, null, 2));
      }
    } else if (!opts.quiet) {
      if (error instanceof Error) {
        console.error(`Error: ${error.message}`);
        if (opts.debug && error.stack) {
          console.error(error.stack);
        }
      } else {
        console.error(`Error: ${String(error)}`);
      }
    }

    return exitCode;
  }
}
