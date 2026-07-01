export type MimicryErrorCode =
  | "INVALID_FIGMA_URL"
  | "MISSING_FIGMA_TOKEN"
  | "FIGMA_API_ERROR"
  | "REGISTRY_NOT_FOUND"
  | "STORY_NOT_LINKED"
  | "MISSING_CACHE"
  | "MISSING_CACHE_PATH"
  | "MISSING_CACHE_FILE"
  | "CACHE_HASH_MISMATCH"
  | "CACHE_DIMENSION_MISMATCH"
  | "STORYBOOK_NOT_REACHABLE"
  | "STORY_ROOT_NOT_FOUND"
  | "SCREENSHOT_FAILED"
  | "COMPARE_FAILED"
  | "DOCTOR_FAILED"
  | "DIMENSION_MISMATCH"
  | "INVALID_ARGUMENT"
  | "UNEXPECTED_ERROR";

export interface NormalizedMimicryError {
  code: MimicryErrorCode;
  message: string;
  stack?: string;
}

export class MimicryError extends Error {
  constructor(
    public readonly code: MimicryErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(redactSecrets(message));
    this.name = "MimicryError";
  }
}

const secretPatterns = [
  /(FIGMA_TOKEN\s*[=:]\s*)([^\s,;]+)/gi,
  /(Authorization:\s*Bearer\s+)([^\s,;]+)/gi,
  /(Bearer\s+)([^\s,;]+)/gi,
  /([?&]token=)([^&\s]+)/gi
];

function redactMatch(_match: string, prefix: string) {
  return `${prefix}[REDACTED]`;
}

export function redactSecrets(value: string) {
  return secretPatterns.reduce(
    (result, pattern) => result.replace(pattern, redactMatch),
    value
  );
}

export function toSafeMessage(error: unknown) {
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Unexpected error";
  return redactSecrets(rawMessage || "Unexpected error");
}

export function normalizeError(
  error: unknown,
  options: { debug?: boolean } = {}
): NormalizedMimicryError {
  const code =
    error instanceof MimicryError ? error.code : ("UNEXPECTED_ERROR" as const);
  const message =
    error instanceof MimicryError ? toSafeMessage(error) : "Unexpected error";

  if (!options.debug) return { code, message };

  const stack =
    error instanceof Error && error.stack
      ? redactSecrets(error.stack)
      : undefined;

  return { code, message, stack };
}
