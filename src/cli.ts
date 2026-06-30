// ponytail: Keep CLI foundation simple, relying on commander's exitOverride for predictable errors.
import { Command } from "commander";

import { MimicryError } from "./core/errors.js";
import type { CliOutput } from "./types/index.js";

export function getExitCode(error: unknown): number {
  if (error && typeof error === "object" && "code" in error) {
    const err = error as { code: string; exitCode?: number };
    // Handle commander built-in errors (help/version is 0, others are 2)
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

  // Handle command outputs dynamically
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

  try {
    // If no command is registered yet and parse is run, commander will throw help/unknown command
    const fullArgv = ["node", "mimicry", ...argv];
    await program.parseAsync(fullArgv);
    return 0;
  } catch (error) {
    const opts = program.opts();
    const exitCode = getExitCode(error);

    // If it's commander help or version, do not treat as an error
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

    // If json mode is enabled
    if (opts.json) {
      const formatted = formatError(error);
      const output: CliOutput<null> = {
        ok: false,
        command: argv[0] || "unknown",
        error: formatted
      };
      console.log(JSON.stringify(output, null, 2));
    } else {
      if (!opts.quiet) {
        if (error instanceof Error) {
          console.error(`Error: ${error.message}`);
          if (opts.debug && error.stack) {
            console.error(error.stack);
          }
        } else {
          console.error(`Error: ${String(error)}`);
        }
      }
    }

    return exitCode;
  }
}
