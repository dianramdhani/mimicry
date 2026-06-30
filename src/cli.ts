// ponytail: Keep CLI foundation simple, relying on commander's exitOverride for predictable errors.
import path from "node:path";

import { Command } from "commander";

import { CacheService } from "./core/cache.js";
import { MimicryError } from "./core/errors.js";
import { FigmaClient } from "./core/figma.js";
import { RegistryService } from "./core/registry.js";
import { SyncService } from "./core/sync.js";
import type { CliOutput } from "./types/index.js";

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
        err.code === "commander.help" ||
        err.code === "commander.helpDisplayed" ||
        err.code === "commander.version"
      ) {
        return 0;
      }
      return 2;
    }
  }

  if (error instanceof MimicryError) {
    switch (error.code) {
      case "STORY_NOT_LINKED":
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
  if (error instanceof Error) {
    return { code: "UNEXPECTED_ERROR", message: error.message };
  }
  return { code: "UNEXPECTED_ERROR", message: String(error) };
}

function printJson<T>(value: CliOutput<T>) {
  console.log(JSON.stringify(value, null, 2));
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
      const formatted = formatError(error);
      const output: CliOutput<null> = {
        ok: false,
        command: argv[0] || "unknown",
        error: formatted
      };
      console.log(JSON.stringify(output, null, 2));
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
