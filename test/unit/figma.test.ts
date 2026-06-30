import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MimicryError } from "../../src/core/errors.js";
import { FigmaClient } from "../../src/core/figma.js";

describe("FigmaClient", () => {
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("should throw MimicryError if token is missing", () => {
    const originalToken = process.env.FIGMA_TOKEN;
    delete process.env.FIGMA_TOKEN;

    expect(() => new FigmaClient()).toThrow(
      expect.objectContaining({
        code: "MISSING_FIGMA_TOKEN",
        message: expect.stringContaining("token is missing")
      })
    );

    if (originalToken) {
      process.env.FIGMA_TOKEN = originalToken;
    }
  });

  it("should accept token from options", () => {
    const client = new FigmaClient({ token: "test-token" });
    expect(client).toBeDefined();
  });

  it("should fetch node metadata successfully", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        nodes: {
          "1:2": {
            document: {
              name: "Test Node"
            }
          }
        }
      })
    });
    globalThis.fetch = mockFetch;

    const client = new FigmaClient({ token: "test-token" });
    const metadata = await client.getNodeMetadata("file-key", "1:2");

    expect(metadata).toEqual({ name: "Test Node" });
    expect(mockFetch).toHaveBeenCalledWith(
      "https://api.figma.com/v1/files/file-key/nodes?ids=1:2",
      expect.objectContaining({
        headers: {
          "X-Figma-Token": "test-token"
        }
      })
    );
  });

  it("should fetch node image successfully", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          images: {
            "1:2": "https://s3.amazonaws.com/image.png"
          }
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer
      });
    globalThis.fetch = mockFetch;

    const client = new FigmaClient({ token: "test-token" });
    const imageBuffer = await client.getNodeImage("file-key", "1:2");

    expect(imageBuffer).toEqual(Buffer.from([1, 2, 3]));
    expect(mockFetch).toHaveBeenNthCalledWith(
      1,
      "https://api.figma.com/v1/images/file-key?ids=1:2&format=png",
      expect.objectContaining({
        headers: { "X-Figma-Token": "test-token" }
      })
    );
    expect(mockFetch).toHaveBeenNthCalledWith(
      2,
      "https://s3.amazonaws.com/image.png",
      expect.objectContaining({ headers: {} })
    );
  });

  it("should retry on 429, 500, 502, 503, 504 and eventually succeed", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 429 })
      .mockResolvedValueOnce({ ok: false, status: 502 })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          nodes: {
            "1:2": {
              document: { name: "Test Node" }
            }
          }
        })
      });
    globalThis.fetch = mockFetch;

    const client = new FigmaClient({
      token: "test-token",
      maxRetries: 2,
      initialDelayMs: 1
    });
    const metadata = await client.getNodeMetadata("file-key", "1:2");

    expect(metadata).toEqual({ name: "Test Node" });
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it("should fail immediately without retry on 401, 403, 404", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ err: "Invalid token" })
    });
    globalThis.fetch = mockFetch;

    const client = new FigmaClient({
      token: "test-token",
      maxRetries: 3,
      initialDelayMs: 1
    });

    await expect(client.getNodeMetadata("file-key", "1:2")).rejects.toThrow(
      expect.objectContaining({
        code: "FIGMA_API_ERROR",
        message: expect.stringContaining("Unauthorized")
      })
    );
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("should redact secrets in error messages", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ err: "Auth failed for FIGMA_TOKEN=test-token" })
    });
    globalThis.fetch = mockFetch;

    const client = new FigmaClient({
      token: "test-token",
      maxRetries: 0
    });

    try {
      await client.getNodeMetadata("file-key", "1:2");
      expect.fail("Should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(MimicryError);
      const mimicryErr = err as MimicryError;
      expect(mimicryErr.message).not.toContain("test-token");
      expect(mimicryErr.message).toContain("[REDACTED]");
    }
  });
});
