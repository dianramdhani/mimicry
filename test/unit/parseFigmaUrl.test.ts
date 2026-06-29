import { describe, expect, it } from "vitest";

import { MimicryError } from "../../src/core/errors.js";
import {
  normalizeNodeId,
  parseFigmaUrl
} from "../../src/core/parseFigmaUrl.js";

describe("Figma URL Parser", () => {
  describe("normalizeNodeId", () => {
    it("should normalize node-id with dash to colon", () => {
      expect(normalizeNodeId("1-2")).toBe("1:2");
    });

    it("should normalize node-id with decoded URL encoded colon", () => {
      expect(normalizeNodeId("1%3A2")).toBe("1:2");
    });

    it("should preserve node-id with colon", () => {
      expect(normalizeNodeId("1:2")).toBe("1:2");
    });
  });

  describe("parseFigmaUrl", () => {
    it("should successfully parse a valid design URL with dash in node-id", () => {
      const url =
        "https://www.figma.com/design/FILE_KEY_ABC/my-design-file?node-id=1-2&viewport=-47%2C267%2C0.63";
      const result = parseFigmaUrl(url);

      expect(result).toEqual({
        fileKey: "FILE_KEY_ABC",
        nodeId: "1:2",
        originalUrl: url
      });
    });

    it("should successfully parse a valid file URL with URL encoded colon in node-id", () => {
      const url =
        "https://www.figma.com/file/FILE_KEY_XYZ/some-file-name?node-id=1%3A2";
      const result = parseFigmaUrl(url);

      expect(result).toEqual({
        fileKey: "FILE_KEY_XYZ",
        nodeId: "1:2",
        originalUrl: url
      });
    });

    it("should successfully parse a valid proto URL with colon in node-id", () => {
      const url = "https://www.figma.com/proto/FILE_KEY_123?node-id=1:2";
      const result = parseFigmaUrl(url);

      expect(result).toEqual({
        fileKey: "FILE_KEY_123",
        nodeId: "1:2",
        originalUrl: url
      });
    });

    it("should parse figma.com design URL without www prefix", () => {
      const url = "https://figma.com/design/FILE_KEY_SUB?node-id=3-4";
      const result = parseFigmaUrl(url);

      expect(result).toEqual({
        fileKey: "FILE_KEY_SUB",
        nodeId: "3:4",
        originalUrl: url
      });
    });

    it("should throw INVALID_FIGMA_URL when node-id is missing", () => {
      const url = "https://www.figma.com/design/FILE_KEY_ABC/my-design-file";
      expect(() => parseFigmaUrl(url)).toThrowError(
        new MimicryError(
          "INVALID_FIGMA_URL",
          "Invalid Figma URL: missing node-id parameter"
        )
      );
    });

    it("should throw INVALID_FIGMA_URL when domain does not contain figma.com", () => {
      const url = "https://www.google.com/design/FILE_KEY_ABC?node-id=1-2";
      expect(() => parseFigmaUrl(url)).toThrowError(
        new MimicryError(
          "INVALID_FIGMA_URL",
          "Invalid Figma URL: hostname must contain figma.com"
        )
      );
    });

    it("should throw INVALID_FIGMA_URL when url path type is not design, file, or proto", () => {
      const url = "https://www.figma.com/archive/FILE_KEY_ABC?node-id=1-2";
      expect(() => parseFigmaUrl(url)).toThrowError(
        new MimicryError(
          "INVALID_FIGMA_URL",
          "Invalid Figma URL: must be a design, file, or proto URL"
        )
      );
    });

    it("should throw INVALID_FIGMA_URL when fileKey is missing", () => {
      const url = "https://www.figma.com/design/?node-id=1-2";
      expect(() => parseFigmaUrl(url)).toThrowError(
        new MimicryError(
          "INVALID_FIGMA_URL",
          "Invalid Figma URL: missing file key"
        )
      );
    });

    it("should throw INVALID_FIGMA_URL on completely malformed URL", () => {
      const url = "not-a-url";
      expect(() => parseFigmaUrl(url)).toThrowError(/Invalid Figma URL:/);
    });
  });
});
