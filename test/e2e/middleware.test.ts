import { type ChildProcess, spawn } from "node:child_process";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureDir = path.resolve(__dirname, "../fixtures/storybook");
const fixtureCacheDir = path.resolve(fixtureDir, ".mimicry/cache");
const fixtureRegistryFile = path.resolve(fixtureDir, ".mimicry/registry.json");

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

describe("Storybook Middleware E2E", () => {
  let storybookProcess: ChildProcess;
  const port = "6011";
  const baseUrl = `http://localhost:${port}`;

  beforeAll(async () => {
    // Start Storybook fixture on port 6011
    storybookProcess = spawn(
      "npm",
      ["run", "storybook", "--", "-p", port, "--ci"],
      {
        cwd: fixtureDir,
        detached: true,
        stdio: "ignore"
      }
    );

    try {
      await waitForUrl(`${baseUrl}/iframe.html`);
    } catch (err) {
      if (storybookProcess.pid) {
        try {
          process.kill(-storybookProcess.pid);
        } catch {
          // ignore
        }
      }
      throw err;
    }
  }, 40000);

  afterAll(async () => {
    if (storybookProcess && storybookProcess.pid) {
      try {
        process.kill(-storybookProcess.pid);
      } catch {
        // ignore
      }
    }
    // Clean up E2E generated fixture files
    await fs.rm(fixtureCacheDir, { recursive: true, force: true });
    await fs.rm(fixtureRegistryFile, { force: true });
  });

  it("Verify status panel endpoint works in fixture Storybook", async () => {
    const res = await fetch(`${baseUrl}/mimicry/status`);
    expect(res.status).toBe(200);

    const body = (await res.json()) as {
      ok: boolean;
      data: { ok: boolean; registryPath: string; cacheDir: string };
    };
    expect(body.ok).toBe(true);
    expect(body.data.ok).toBe(true);
    expect(body.data.registryPath).toBeDefined();
    expect(body.data.cacheDir).toBeDefined();
  }, 15000);

  it("Verify link endpoint works in fixture Storybook", async () => {
    const res = await fetch(`${baseUrl}/mimicry/link`, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        storyId: "components-button--static",
        figmaUrl: "https://www.figma.com/file/abc/Test?node-id=1:2",
        force: true
      })
    });
    expect(res.status).toBe(200);

    const body = (await res.json()) as {
      ok: boolean;
      data: { mapping: { storyId: string } };
    };
    expect(body.ok).toBe(true);
    expect(body.data.mapping.storyId).toBe("components-button--static");
  }, 15000);

  it("Verify POST /compare returns setup error when Storybook URL is unreachable", async () => {
    // Write dummy cache image so it attempts screenshotting
    const targetDir = path.resolve(
      fixtureCacheDir,
      "components-button--static"
    );
    await fs.mkdir(targetDir, { recursive: true });
    const figmaPngPath = path.join(targetDir, "figma.png");
    await fs.writeFile(figmaPngPath, "dummy figma image");

    const res = await fetch(`${baseUrl}/mimicry/compare`, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        storyId: "components-button--static",
        storybookUrl: "http://localhost:12345"
      })
    });

    const body = (await res.json()) as {
      ok: boolean;
      error: { code: string; message: string };
    };
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("STORYBOOK_NOT_REACHABLE");
    expect(body.error.message).toContain(
      "Storybook is not reachable at http://localhost:12345"
    );
  }, 15000);

  it("Verify asset endpoint serves cache image and rejects path traversal", async () => {
    const targetDir = path.resolve(
      fixtureCacheDir,
      "components-button--static"
    );
    await fs.mkdir(targetDir, { recursive: true });

    const figmaPngPath = path.join(targetDir, "figma.png");
    const dummyContent = "dummy png data";
    await fs.writeFile(figmaPngPath, dummyContent);

    // 2. Request figma.png
    const res = await fetch(
      `${baseUrl}/mimicry/asset?path=components-button--static/figma.png`
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      data: { path: string; contentBase64: string };
    };
    expect(body.ok).toBe(true);
    expect(body.data.path).toBe("components-button--static/figma.png");
    expect(Buffer.from(body.data.contentBase64, "base64").toString()).toBe(
      dummyContent
    );

    // 3. Path traversal test
    const traversalRes = await fetch(
      `${baseUrl}/mimicry/asset?path=../../package.json`
    );
    const traversalBody = (await traversalRes.json()) as {
      ok: boolean;
      error: { code: string; message: string };
    };
    expect(traversalBody.ok).toBe(false);
    expect(traversalBody.error.code).toBe("INVALID_ARGUMENT");
    expect(traversalBody.error.message).toContain("traversal");
  }, 15000);

  it("Verify token is never returned in response", async () => {
    // Set a dummy token in environment
    const originalToken = process.env.FIGMA_TOKEN;
    process.env.FIGMA_TOKEN = "secret_figma_token_12345";

    try {
      // Trigger a sync which will fail (due to fake URL/fake token)
      const res = await fetch(`${baseUrl}/mimicry/sync`, {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          storyId: "components-button--static"
        })
      });

      const bodyText = await res.text();
      // Ensure the actual secret token is NEVER present in the raw body response
      expect(bodyText).not.toContain("secret_figma_token_12345");
    } finally {
      if (originalToken) {
        process.env.FIGMA_TOKEN = originalToken;
      } else {
        delete process.env.FIGMA_TOKEN;
      }
    }
  }, 15000);
});
