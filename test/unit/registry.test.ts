import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { MimicryError } from "../../src/core/errors.js";
import { RegistryService } from "../../src/core/registry.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tempDir = path.join(__dirname, "../../node_modules/.tmp-registry");
const registryPath = path.join(tempDir, "registry.json");

describe("RegistryService", () => {
  let service: RegistryService;

  beforeEach(async () => {
    await fs.mkdir(tempDir, { recursive: true });
    service = new RegistryService(registryPath);
  });

  afterEach(async () => {
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  it("should create an empty registry if missing on read", async () => {
    const registry = await service.read();
    expect(registry).toEqual({
      version: 1,
      stories: {}
    });

    const fileExists = await fs
      .stat(registryPath)
      .then(() => true)
      .catch(() => false);
    expect(fileExists).toBe(true);
  });

  it("should parse an existing registry successfully", async () => {
    const initialData = {
      version: 1,
      stories: {
        "story-1": {
          storyId: "story-1",
          figmaUrl: "https://www.figma.com/design/FILE_KEY/name?node-id=1-2",
          fileKey: "FILE_KEY",
          nodeId: "1:2"
        }
      }
    };
    await fs.writeFile(registryPath, JSON.stringify(initialData), "utf-8");

    const registry = await service.read();
    expect(registry).toEqual(initialData);
  });

  it("should throw MimicryError if registry version is not 1", async () => {
    const invalidData = {
      version: 2,
      stories: {}
    };
    await fs.writeFile(registryPath, JSON.stringify(invalidData), "utf-8");

    await expect(service.read()).rejects.toThrowError(
      new MimicryError(
        "UNEXPECTED_ERROR",
        "Invalid registry format: version must be 1 and stories must be an object"
      )
    );
  });

  it("should throw MimicryError if registry is malformed JSON", async () => {
    await fs.writeFile(registryPath, "{ invalid json", "utf-8");

    await expect(service.read()).rejects.toThrowError(
      /Malformed registry JSON/
    );
  });

  it("should link a new story mapping", async () => {
    const figmaUrl = "https://www.figma.com/design/FILE_KEY/name?node-id=1-2";
    const mapping = await service.linkStory({
      storyId: "btn-primary",
      figmaUrl
    });

    expect(mapping).toEqual({
      storyId: "btn-primary",
      figmaUrl,
      fileKey: "FILE_KEY",
      nodeId: "1:2"
    });

    const stored = await service.getStory("btn-primary");
    expect(stored).toEqual(mapping);
  });

  it("should reject linking if story already linked and force is false", async () => {
    const figmaUrl = "https://www.figma.com/design/FILE_KEY/name?node-id=1-2";
    await service.linkStory({
      storyId: "btn-primary",
      figmaUrl
    });

    await expect(
      service.linkStory({
        storyId: "btn-primary",
        figmaUrl
      })
    ).rejects.toThrowError(
      new MimicryError(
        "INVALID_ARGUMENT",
        'Story "btn-primary" is already linked. Use force to overwrite.'
      )
    );
  });

  it("should allow linking if story already linked and force is true", async () => {
    const figmaUrl1 = "https://www.figma.com/design/FILE_KEY1/name?node-id=1-2";
    const figmaUrl2 = "https://www.figma.com/design/FILE_KEY2/name?node-id=3-4";

    await service.linkStory({
      storyId: "btn-primary",
      figmaUrl: figmaUrl1
    });

    const mapping = await service.linkStory({
      storyId: "btn-primary",
      figmaUrl: figmaUrl2,
      force: true
    });

    expect(mapping.fileKey).toBe("FILE_KEY2");
    expect(mapping.nodeId).toBe("3:4");
  });

  it("should update an existing story mapping", async () => {
    await service.linkStory({
      storyId: "btn-primary",
      figmaUrl: "https://www.figma.com/design/FILE_KEY/name?node-id=1-2"
    });

    const updated = await service.updateStory("btn-primary", {
      nodeName: "Primary Button",
      figmaWidth: 100
    });

    expect(updated.nodeName).toBe("Primary Button");
    expect(updated.figmaWidth).toBe(100);
    expect(updated.storyId).toBe("btn-primary");

    const stored = await service.getStory("btn-primary");
    expect(stored?.nodeName).toBe("Primary Button");
  });

  it("should throw MimicryError when updating an unlinked story", async () => {
    await expect(
      service.updateStory("btn-primary", { nodeName: "Primary" })
    ).rejects.toThrowError(
      new MimicryError(
        "STORY_NOT_LINKED",
        'Story "btn-primary" has not been linked to Figma yet.'
      )
    );
  });

  it("should list stories in the order they were registered", async () => {
    await service.linkStory({
      storyId: "btn-primary",
      figmaUrl: "https://www.figma.com/design/FILE_KEY/name?node-id=1-2"
    });

    await service.linkStory({
      storyId: "btn-secondary",
      figmaUrl: "https://www.figma.com/design/FILE_KEY/name?node-id=3-4"
    });

    const list = await service.listStories();
    expect(list.length).toBe(2);
    expect(list[0].storyId).toBe("btn-primary");
    expect(list[1].storyId).toBe("btn-secondary");
  });
});
