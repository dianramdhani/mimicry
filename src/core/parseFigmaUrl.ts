import { MimicryError } from "./errors.js";

export interface ParsedFigmaUrl {
  fileKey: string;
  nodeId: string;
  originalUrl: string;
}

export function normalizeNodeId(rawNodeId: string): string {
  const decoded = decodeURIComponent(rawNodeId);
  return decoded.replace(/-/g, ":");
}

export function parseFigmaUrl(url: string): ParsedFigmaUrl {
  try {
    const parsedUrl = new URL(url);
    if (!parsedUrl.hostname.includes("figma.com")) {
      throw new MimicryError(
        "INVALID_FIGMA_URL",
        "Invalid Figma URL: hostname must contain figma.com"
      );
    }

    const pathSegments = parsedUrl.pathname.split("/").filter(Boolean);
    const type = pathSegments[0];
    if (type !== "design" && type !== "file" && type !== "proto") {
      throw new MimicryError(
        "INVALID_FIGMA_URL",
        "Invalid Figma URL: must be a design, file, or proto URL"
      );
    }

    const fileKey = pathSegments[1];
    if (!fileKey) {
      throw new MimicryError(
        "INVALID_FIGMA_URL",
        "Invalid Figma URL: missing file key"
      );
    }

    const nodeIdParam = parsedUrl.searchParams.get("node-id");
    if (!nodeIdParam) {
      throw new MimicryError(
        "INVALID_FIGMA_URL",
        "Invalid Figma URL: missing node-id parameter"
      );
    }

    const nodeId = normalizeNodeId(nodeIdParam);

    return {
      fileKey,
      nodeId,
      originalUrl: url
    };
  } catch (error) {
    if (error instanceof MimicryError) {
      throw error;
    }
    throw new MimicryError(
      "INVALID_FIGMA_URL",
      `Invalid Figma URL: ${error instanceof Error ? error.message : "Malformed URL"}`
    );
  }
}
