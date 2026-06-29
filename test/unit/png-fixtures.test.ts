import fs from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { pngFixtures } from "../fixtures/png/index.js";

function readPngSize(buffer: Buffer) {
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20)
  };
}

describe("png fixtures", () => {
  it("keeps the reusable fixture set on disk with documented sizes", async () => {
    const entries = Object.values(pngFixtures);

    expect(entries).toHaveLength(8);

    for (const fixture of entries) {
      const buffer = await fs.readFile(fixture.path);

      expect(buffer.subarray(0, 8)).toEqual(
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      );
      expect(readPngSize(buffer)).toEqual({
        width: fixture.width,
        height: fixture.height
      });
    }
  });
});
