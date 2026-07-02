import { type ChildProcess, exec, spawn } from "node:child_process";
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { chromium } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const execPromise = promisify(exec);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const binPath = path.resolve(repoRoot, "bin/mimicry.js");
const fixtureDir = path.resolve(__dirname, "../fixtures/storybook");

function waitForUrl(url: string, timeoutMs = 25000): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    function check() {
      http
        .get(url, (res) => {
          if (res.statusCode === 200) {
            resolve();
          } else {
            fallback();
          }
        })
        .on("error", () => {
          fallback();
        });
    }

    function fallback() {
      if (Date.now() - start > timeoutMs) {
        reject(new Error(`Timeout waiting for URL: ${url}`));
      } else {
        setTimeout(check, 500);
      }
    }

    check();
  });
}

describe("CLI E2E tests", () => {
  let storybookProcess: ChildProcess;
  let mockFigmaServer: http.Server;
  let fixtureWorkDir: string;
  const storybookPort = "6015";
  const figmaPort = 6016;
  const storybookUrl = `http://localhost:${storybookPort}`;
  const figmaApiBaseUrl = `http://127.0.0.1:${figmaPort}`;

  beforeAll(async () => {
    fixtureWorkDir = await fs.mkdtemp(
      path.join(os.tmpdir(), "mimicry-cli-e2e-")
    );
    const workCacheDir = path.resolve(fixtureWorkDir, ".mimicry/cache");
    const workRegistryFile = path.resolve(
      fixtureWorkDir,
      ".mimicry/registry.json"
    );

    // 1. Clean up any existing files in the isolated CLI workdir
    await fs.rm(workCacheDir, { recursive: true, force: true });
    await fs.rm(workRegistryFile, { force: true });

    // 2. Start Storybook dynamically on port 6015
    storybookProcess = spawn(
      "npx",
      ["storybook", "dev", "-p", storybookPort, "--ci"],
      {
        cwd: fixtureDir,
        detached: true,
        stdio: "ignore"
      }
    );

    // 3. Start mock Figma API server on port 6016
    mockFigmaServer = http.createServer(async (req, res) => {
      const url = req.url || "";

      if (url.includes("/v1/files/") && url.includes("/nodes")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            nodes: {
              "1:2": {
                document: {
                  name: "FAQ Section"
                }
              }
            }
          })
        );
        return;
      }

      if (url.includes("/v1/images/")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            images: {
              "1:2": `${figmaApiBaseUrl}/static-figma-image.png`
            }
          })
        );
        return;
      }

      if (url.endsWith("/static-figma-image.png")) {
        // Read a real, reasonably-sized PNG file to avoid 2x2 viewport issues
        const figmaImageFixture = path.resolve(
          fixtureDir,
          "node_modules/@storybook/core/assets/docs/message-reference.png"
        );
        const imageBuffer = await fs.readFile(figmaImageFixture);
        res.writeHead(200, { "Content-Type": "image/png" });
        res.end(imageBuffer);
        return;
      }

      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => {
      mockFigmaServer.listen(figmaPort, "127.0.0.1", resolve);
    });

    try {
      await waitForUrl(`${storybookUrl}/iframe.html`);
      // Warm up Storybook to let Vite finish compilation and optimization
      const browser = await chromium.launch({ headless: true });
      const page = await browser.newPage();
      page.on("console", (msg) => console.log("WARMUP PAGE LOG:", msg.text()));
      page.on("pageerror", (err) =>
        console.error("WARMUP PAGE ERROR:", err.message)
      );
      await page.goto(
        `${storybookUrl}/iframe.html?id=components-button--static`,
        {
          waitUntil: "networkidle",
          timeout: 30000
        }
      );
      await page.waitForSelector("#storybook-root", {
        state: "visible",
        timeout: 30000
      });
      await browser.close();
    } catch (err) {
      if (storybookProcess.pid) {
        try {
          process.kill(-storybookProcess.pid);
        } catch {
          // ignore
        }
      }
      mockFigmaServer.close();
      throw err;
    }
  }, 60000);

  afterAll(async () => {
    if (storybookProcess && storybookProcess.pid) {
      try {
        process.kill(-storybookProcess.pid);
      } catch {
        // ignore
      }
    }
    if (mockFigmaServer) {
      mockFigmaServer.close();
    }
    if (fixtureWorkDir) {
      await fs.rm(fixtureWorkDir, { recursive: true, force: true });
    }
  });

  it("should successfully execute link → sync → compare flow via CLI", async () => {
    // 1. Run "link" command
    const figmaUrl = "https://www.figma.com/design/FILE_KEY/name?node-id=1-2";
    const linkCmd = `node "${binPath}" link --story-id "components-button--static" --figma-url "${figmaUrl}"`;
    const { stdout: linkStdout } = await execPromise(linkCmd, {
      cwd: fixtureWorkDir
    });
    expect(linkStdout).toContain(
      'Linked story "components-button--static" to Figma.'
    );

    // Verify registry file is written correctly
    const registryContent = await fs.readFile(
      path.resolve(fixtureWorkDir, ".mimicry/registry.json"),
      "utf-8"
    );
    const registry = JSON.parse(registryContent);
    expect(registry.stories["components-button--static"]).toBeDefined();
    expect(registry.stories["components-button--static"].fileKey).toBe(
      "FILE_KEY"
    );
    expect(registry.stories["components-button--static"].nodeId).toBe("1:2");

    // 2. Run "sync" command
    const syncCmd = `node "${binPath}" sync --story-id "components-button--static"`;
    const { stdout: syncStdout } = await execPromise(syncCmd, {
      cwd: fixtureWorkDir,
      env: {
        ...process.env,
        FIGMA_TOKEN: "test-token",
        FIGMA_API_BASE_URL: figmaApiBaseUrl
      }
    });
    expect(syncStdout).toContain('Synced story "components-button--static".');

    // Verify cache file was downloaded
    const figmaPngPath = path.resolve(
      fixtureWorkDir,
      ".mimicry/cache",
      "components-button--static/figma.png"
    );
    await expect(fs.access(figmaPngPath)).resolves.not.toThrow();

    // 3. Run "compare" command
    // We expect comparison to fail with dimension mismatch (which returns exit code 1)
    const compareCmd = `node "${binPath}" compare --story-id "components-button--static" --storybook-url "${storybookUrl}"`;

    let compareError: {
      code?: number;
      stdout?: string;
      stderr?: string;
    } | null = null;
    try {
      await execPromise(compareCmd, { cwd: fixtureWorkDir });
    } catch (err) {
      compareError = err as { code?: number; stdout?: string; stderr?: string };
    }

    expect(compareError).toBeDefined();
    expect(compareError?.code).toBe(1); // Exit code 1 for comparison failure/mismatch
    expect(compareError?.stderr || compareError?.stdout).toContain(
      "Image dimension mismatch"
    );

    // Verify that story.png and diff.png (or metadata) are generated in the cache
    const storyPngPath = path.resolve(
      fixtureWorkDir,
      ".mimicry/cache",
      "components-button--static/story.png"
    );
    await expect(fs.access(storyPngPath)).resolves.not.toThrow();
  }, 30000);

  it("should support --all flag on compare and serialize execution", async () => {
    // 1. Run compare --all command
    const compareAllCmd = `node "${binPath}" compare --all --storybook-url "${storybookUrl}"`;

    let compareAllError: {
      code?: number;
      stdout?: string;
      stderr?: string;
    } | null = null;
    try {
      await execPromise(compareAllCmd, { cwd: fixtureWorkDir });
    } catch (err) {
      compareAllError = err as {
        code?: number;
        stdout?: string;
        stderr?: string;
      };
    }

    expect(compareAllError).toBeDefined();
    expect(compareAllError?.code).toBe(1);
    expect(compareAllError?.stderr || compareAllError?.stdout).toContain(
      "Compare failed: 0 failed, 1 errors"
    );
  }, 20000);
});
