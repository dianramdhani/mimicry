import { describe, expect, it } from "vitest";

import {
  MimicryError,
  normalizeError,
  redactSecrets,
  toSafeMessage
} from "../../src/index.js";

describe("errors", () => {
  it("keeps stable codes on MimicryError instances", () => {
    const error = new MimicryError(
      "MISSING_FIGMA_TOKEN",
      "Missing FIGMA_TOKEN=abc123"
    );

    expect(error.code).toBe("MISSING_FIGMA_TOKEN");
    expect(error.message).toBe("Missing FIGMA_TOKEN=[REDACTED]");
  });

  it("redacts token-like values from safe messages", () => {
    expect(
      toSafeMessage(
        "Authorization: Bearer super-secret and https://example.test?token=raw"
      )
    ).toBe(
      "Authorization: Bearer [REDACTED] and https://example.test?token=[REDACTED]"
    );

    expect(redactSecrets("FIGMA_TOKEN: abc123")).toBe(
      "FIGMA_TOKEN: [REDACTED]"
    );
  });

  it("returns generic unexpected errors unless debug output is requested", () => {
    const unexpected = new Error("Bearer very-secret exploded");
    const safe = normalizeError(unexpected);
    const debug = normalizeError(unexpected, { debug: true });

    expect(safe).toEqual({
      code: "UNEXPECTED_ERROR",
      message: "Unexpected error"
    });
    expect(debug.code).toBe("UNEXPECTED_ERROR");
    expect(debug.message).toBe("Unexpected error");
    expect(debug.stack).toContain("Bearer [REDACTED] exploded");
  });
});
