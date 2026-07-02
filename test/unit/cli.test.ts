import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi
} from "vitest";

import {
  formatCompareSummary,
  formatError,
  getExitCode,
  runCli
} from "../../src/cli.js";
import { MimicryError } from "../../src/core/errors.js";
import { pngFixtures } from "../fixtures/png/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tmpDir = path.resolve(__dirname, "../tmp-cli-test");

describe("CLI Foundation", () => {
  let logSpy: MockInstance;
  let errorSpy: MockInstance;
  let stdoutWriteSpy: MockInstance;
  let stderrWriteSpy: MockInstance;
  let cwd: string;
  let originalReadFile: typeof fs.readFile;

  beforeEach(async () => {
    cwd = process.cwd();
    originalReadFile = fs.readFile;
    await fs.rm(tmpDir, { recursive: true, force: true });
    await fs.mkdir(tmpDir, { recursive: true });
    process.chdir(tmpDir);
    logSpy = vi
      .spyOn(console, "log")
      .mockImplementation(() => {}) as unknown as MockInstance;
    errorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {}) as unknown as MockInstance;
    stdoutWriteSpy = vi
      .spyOn(process.stdout, "write")
      .mockImplementation(() => true) as unknown as MockInstance;
    stderrWriteSpy = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true) as unknown as MockInstance;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.chdir(cwd);
  });

  it("exits with 0 when help is requested", async () => {
    const code = await runCli(["--help"]);
    expect(code).toBe(0);
    expect(stdoutWriteSpy).toHaveBeenCalled();
  });

  it("exits with 0 when version is requested", async () => {
    const code = await runCli(["--version"]);
    expect(code).toBe(0);
    expect(stdoutWriteSpy).toHaveBeenCalled();
  });

  it("returns 2 for unknown commands or options", async () => {
    const code = await runCli(["--invalid-option"]);
    expect(code).toBe(2);
    expect(stderrWriteSpy).toHaveBeenCalled();
  });

  it("supports --json mode on error", async () => {
    const code = await runCli(["--invalid-option", "--json"]);
    expect(code).toBe(2);

    expect(logSpy).toHaveBeenCalled();
    const printed = JSON.parse(logSpy.mock.calls[0][0]);
    expect(printed).toEqual({
      ok: false,
      command: "--invalid-option",
      error: {
        code: "INVALID_ARGUMENT",
        message: expect.stringContaining("unknown option")
      }
    });
  });

  it("supports --quiet mode", async () => {
    const code = await runCli(["--invalid-option", "--quiet"]);
    expect(code).toBe(2);
    expect(stderrWriteSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("links a story and writes the registry", async () => {
    const code = await runCli([
      "link",
      "--story-id",
      "story-1",
      "--figma-url",
      "https://www.figma.com/file/FILE_KEY/name?node-id=1:2"
    ]);

    expect(code).toBe(0);
    const registry = JSON.parse(
      await fs.readFile(path.join(tmpDir, ".mimicry/registry.json"), "utf-8")
    );
    expect(registry.stories["story-1"]).toMatchObject({
      storyId: "story-1",
      fileKey: "FILE_KEY",
      nodeId: "1:2"
    });
  });

  it("rejects linking an existing story without --force", async () => {
    await runCli([
      "link",
      "--story-id",
      "story-1",
      "--figma-url",
      "https://www.figma.com/file/FILE_KEY/name?node-id=1:2"
    ]);

    const code = await runCli([
      "link",
      "--story-id",
      "story-1",
      "--figma-url",
      "https://www.figma.com/file/FILE_KEY/name?node-id=3:4"
    ]);

    expect(code).toBe(2);
  });

  it("links and syncs when --sync is provided", async () => {
    process.env.FIGMA_TOKEN = "test-token";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/nodes?ids=1:2")) {
          return new Response(
            JSON.stringify({
              nodes: {
                "1:2": { document: { name: "Header / Main" } }
              }
            }),
            { status: 200 }
          );
        }
        if (url.includes("/images/FILE_KEY")) {
          return new Response(
            JSON.stringify({
              images: {
                "1:2": "https://example.com/figma.png"
              }
            }),
            { status: 200 }
          );
        }
        if (url === "https://example.com/figma.png") {
          return new Response(
            await originalReadFile(pngFixtures.identicalBase.path),
            {
              status: 200
            }
          );
        }
        return new Response("not found", { status: 404 });
      });

    const code = await runCli([
      "link",
      "--story-id",
      "story-2",
      "--figma-url",
      "https://www.figma.com/file/FILE_KEY/name?node-id=1:2",
      "--sync"
    ]);

    expect(code).toBe(0);
    expect(fetchSpy).toHaveBeenCalled();
    const registry = JSON.parse(
      await fs.readFile(path.join(tmpDir, ".mimicry/registry.json"), "utf-8")
    );
    expect(registry.stories["story-2"].figmaImagePath).toContain(
      ".mimicry/cache/story-2/figma.png"
    );
  });

  it("syncs a single story", async () => {
    await runCli([
      "link",
      "--story-id",
      "story-1",
      "--figma-url",
      "https://www.figma.com/file/FILE_KEY/name?node-id=1:2"
    ]);

    process.env.FIGMA_TOKEN = "test-token";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/nodes?ids=1:2")) {
          return new Response(
            JSON.stringify({
              nodes: {
                "1:2": { document: { name: "Header / Main" } }
              }
            }),
            { status: 200 }
          );
        }
        if (url.includes("/images/FILE_KEY")) {
          return new Response(
            JSON.stringify({
              images: {
                "1:2": "https://example.com/figma.png"
              }
            }),
            { status: 200 }
          );
        }
        if (url === "https://example.com/figma.png") {
          return new Response(
            await originalReadFile(pngFixtures.identicalBase.path),
            { status: 200 }
          );
        }
        return new Response("not found", { status: 404 });
      });

    const code = await runCli(["sync", "--story-id", "story-1"]);

    expect(code).toBe(0);
    expect(fetchSpy).toHaveBeenCalled();
  });

  it("syncs all stories", async () => {
    await runCli([
      "link",
      "--story-id",
      "story-1",
      "--figma-url",
      "https://www.figma.com/file/FILE_KEY/name?node-id=1:2"
    ]);
    await runCli([
      "link",
      "--story-id",
      "story-2",
      "--figma-url",
      "https://www.figma.com/file/FILE_KEY/name?node-id=1:2"
    ]);

    process.env.FIGMA_TOKEN = "test-token";
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/nodes?ids=1:2")) {
          return new Response(
            JSON.stringify({
              nodes: {
                "1:2": { document: { name: "Header / Main" } }
              }
            }),
            { status: 200 }
          );
        }
        if (url.includes("/images/FILE_KEY")) {
          return new Response(
            JSON.stringify({
              images: {
                "1:2": "https://example.com/figma.png"
              }
            }),
            { status: 200 }
          );
        }
        if (url === "https://example.com/figma.png") {
          return new Response(
            await originalReadFile(pngFixtures.identicalBase.path),
            { status: 200 }
          );
        }
        return new Response("not found", { status: 404 });
      }
    );

    const code = await runCli(["sync", "--all"]);

    expect(code).toBe(0);
  });

  it("rejects sync without a target", async () => {
    const code = await runCli(["sync"]);
    expect(code).toBe(2);
  });

  it("compare --all returns 1 when a story is missing cache", async () => {
    await runCli([
      "link",
      "--story-id",
      "story-1",
      "--figma-url",
      "https://www.figma.com/file/FILE_KEY/name?node-id=1:2"
    ]);

    process.env.FIGMA_TOKEN = "test-token";
    vi.spyOn(globalThis, "fetch").mockImplementation(
      async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/nodes?ids=1:2")) {
          return new Response(
            JSON.stringify({
              nodes: {
                "1:2": { document: { name: "Header / Main" } }
              }
            }),
            { status: 200 }
          );
        }
        if (url.includes("/images/FILE_KEY")) {
          return new Response(
            JSON.stringify({
              images: {
                "1:2": "https://example.com/figma.png"
              }
            }),
            { status: 200 }
          );
        }
        return new Response("not found", { status: 404 });
      }
    );

    const code = await runCli([
      "compare",
      "--all",
      "--storybook-url",
      "http://localhost:6010",
      "--json"
    ]);

    expect(code).toBe(1);
    const printed = JSON.parse(logSpy.mock.calls.at(-1)?.[0] as string);
    expect(printed.ok).toBe(false);
  });

  it("compare --json emits only one JSON object on failure", async () => {
    const code = await runCli([
      "compare",
      "--story-id",
      "missing-story",
      "--json"
    ]);

    expect(code).toBe(1);
    expect(logSpy.mock.calls).toHaveLength(1);
  });

  it("formats compare summary with exact similarity and threshold", () => {
    expect(
      formatCompareSummary({
        storyId: "story-1",
        status: "failed",
        source: "cache",
        similarity: 44.74,
        threshold: 44
      })
    ).toBe(
      [
        "Status: failed",
        "Similarity: 44.74%",
        "Threshold: 44%",
        "Gap: 0.74%"
      ].join("\n")
    );
  });

  it("doctor --json returns non-zero on failing setup", async () => {
    const code = await runCli(["doctor", "--json"]);

    expect(code).toBe(1);
    expect(logSpy.mock.calls).toHaveLength(1);
    const printed = JSON.parse(logSpy.mock.calls[0][0]);
    expect(printed.ok).toBe(false);
  });

  it("clean --story-id removes only the story cache", async () => {
    const storyDir = path.join(tmpDir, ".mimicry/cache/story-1");
    await fs.mkdir(storyDir, { recursive: true });
    await fs.writeFile(path.join(storyDir, "figma.png"), "data");
    await fs.writeFile(path.join(tmpDir, ".mimicry/registry.json"), "{}");

    const code = await runCli(["clean", "--story-id", "story-1"]);

    expect(code).toBe(0);
    await expect(fs.access(storyDir)).rejects.toThrow();
    await expect(
      fs.access(path.join(tmpDir, ".mimicry/registry.json"))
    ).resolves.not.toThrow();
  });

  it("clean --all removes the cache root and keeps registry intact", async () => {
    const cacheRoot = path.join(tmpDir, ".mimicry/cache/story-1");
    await fs.mkdir(cacheRoot, { recursive: true });
    await fs.writeFile(path.join(cacheRoot, "figma.png"), "data");
    await fs.mkdir(path.join(tmpDir, ".mimicry"), { recursive: true });
    await fs.writeFile(path.join(tmpDir, ".mimicry/registry.json"), "{}");

    const code = await runCli(["clean", "--all"]);

    expect(code).toBe(0);
    await expect(
      fs.access(path.join(tmpDir, ".mimicry/cache"))
    ).rejects.toThrow();
    await expect(
      fs.access(path.join(tmpDir, ".mimicry/registry.json"))
    ).resolves.not.toThrow();
  });

  it("clean rejects missing target", async () => {
    const code = await runCli(["clean"]);
    expect(code).toBe(2);
  });
});

describe("CLI helper functions", () => {
  it("getExitCode maps MimicryErrors correctly", () => {
    expect(getExitCode(new MimicryError("STORY_NOT_LINKED", "err"))).toBe(1);
    expect(getExitCode(new MimicryError("INVALID_FIGMA_URL", "err"))).toBe(2);
    expect(getExitCode(new MimicryError("MISSING_FIGMA_TOKEN", "err"))).toBe(3);
    expect(getExitCode(new MimicryError("UNEXPECTED_ERROR", "err"))).toBe(4);
    expect(getExitCode(new Error("generic"))).toBe(4);
  });

  it("formatError formats errors correctly", () => {
    const mimicryErr = new MimicryError("STORY_NOT_LINKED", "err message");
    expect(formatError(mimicryErr)).toEqual({
      code: "STORY_NOT_LINKED",
      message: "err message"
    });

    const genericErr = new Error("generic message");
    expect(formatError(genericErr)).toEqual({
      code: "UNEXPECTED_ERROR",
      message: "generic message"
    });
  });
});
