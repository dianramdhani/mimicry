import { MimicryError } from "./errors.js";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface FigmaClientOptions {
  token?: string;
  maxRetries?: number;
  initialDelayMs?: number;
  baseUrl?: string;
}

export interface FigmaClientLike {
  getNodeMetadata(fileKey: string, nodeId: string): Promise<{ name: string }>;
  getNodeImage(fileKey: string, nodeId: string): Promise<Buffer>;
}

export class FigmaClient {
  private readonly token: string;
  private readonly maxRetries: number;
  private readonly initialDelayMs: number;
  private readonly baseUrl: string;

  constructor(options: FigmaClientOptions = {}) {
    const token = options.token || process.env.FIGMA_TOKEN;
    if (!token) {
      throw new MimicryError(
        "MISSING_FIGMA_TOKEN",
        "Figma API token is missing. Please configure it in your environment or .env file as FIGMA_TOKEN."
      );
    }
    this.token = token;
    this.maxRetries =
      typeof options.maxRetries === "number" ? options.maxRetries : 3;
    this.initialDelayMs =
      typeof options.initialDelayMs === "number"
        ? options.initialDelayMs
        : 1000;
    this.baseUrl =
      options.baseUrl ||
      process.env.FIGMA_API_BASE_URL ||
      "https://api.figma.com";
  }

  private async request(
    url: string,
    options: { useAuth?: boolean } = {}
  ): Promise<Response> {
    const useAuth = options.useAuth ?? true;
    const headers: Record<string, string> = {};

    if (useAuth) {
      headers["X-Figma-Token"] = this.token;
    }

    let attempt = 0;
    while (true) {
      try {
        const response = await fetch(url, { headers });
        if (response.ok) {
          return response;
        }

        const status = response.status;
        const shouldRetry = [429, 500, 502, 503, 504].includes(status);
        if (shouldRetry && attempt < this.maxRetries) {
          const delayMs = this.initialDelayMs * Math.pow(2, attempt);
          await sleep(delayMs);
          attempt++;
          continue;
        }

        // Handle specific unauthorized error
        if (status === 401 || status === 403) {
          throw new MimicryError(
            "FIGMA_API_ERROR",
            `Unauthorized: Invalid or expired FIGMA_TOKEN. (Status ${status})`,
            { status }
          );
        }

        // Non-retryable error
        let errorMsg = `Figma API request failed with status ${status}`;
        try {
          const body = await response.json();
          if (body && typeof body === "object" && "err" in body) {
            errorMsg = `Figma API Error: ${body.err} (Status ${status})`;
          }
        } catch {
          // Ignore JSON parsing failure
        }

        throw new MimicryError("FIGMA_API_ERROR", errorMsg, { status });
      } catch (err) {
        if (err instanceof MimicryError) {
          throw err;
        }

        if (attempt < this.maxRetries) {
          const delayMs = this.initialDelayMs * Math.pow(2, attempt);
          await sleep(delayMs);
          attempt++;
          continue;
        }

        throw new MimicryError(
          "FIGMA_API_ERROR",
          `Network error during Figma API request: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  }

  async getNodeMetadata(
    fileKey: string,
    nodeId: string
  ): Promise<{ name: string }> {
    const url = `${this.baseUrl}/v1/files/${fileKey}/nodes?ids=${nodeId}`;
    const response = await this.request(url);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = (await response.json()) as any;

    const node =
      data.nodes?.[nodeId] ||
      data.nodes?.[nodeId.replace(":", "-")] ||
      data.nodes?.[nodeId.replace("-", ":")];

    if (!node || !node.document) {
      throw new MimicryError(
        "FIGMA_API_ERROR",
        `Node "${nodeId}" not found in Figma file "${fileKey}".`
      );
    }

    return {
      name: node.document.name || "Unnamed Node"
    };
  }

  async getNodeImage(fileKey: string, nodeId: string): Promise<Buffer> {
    const url = `${this.baseUrl}/v1/images/${fileKey}?ids=${nodeId}&format=png`;
    const response = await this.request(url);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = (await response.json()) as any;

    const imageUrl =
      data.images?.[nodeId] ||
      data.images?.[nodeId.replace(":", "-")] ||
      data.images?.[nodeId.replace("-", ":")];

    if (!imageUrl) {
      throw new MimicryError(
        "FIGMA_API_ERROR",
        `Failed to retrieve image URL for node "${nodeId}" from Figma.`
      );
    }

    const imgResponse = await this.request(imageUrl, { useAuth: false });
    const arrayBuffer = await imgResponse.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }
}
