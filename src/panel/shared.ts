import type { MimicryPreviewParameters } from "../preview";
import type { CompareResult, StoryFigmaMapping } from "../types";
import type {
  ComparePayload,
  LinkPayload,
  PanelStatus,
  RegistryPayload,
  StatusPayload,
  SyncPayload
} from "./types";

export type {
  ComparePayload,
  LinkPayload,
  PanelStatus,
  RegistryPayload,
  StatusPayload,
  SyncPayload
};

export {
  defaultPreviewMode,
  defaultPreviewState,
  loadPreviewModePreference,
  previewModes,
  previewModeStorageKey,
  savePreviewModePreference,
  usePreviewModePreference
} from "./hooks/usePreviewModePreference";

export function resolvePanelStatus(input: {
  mapping?: StoryFigmaMapping;
  compareResult?: CompareResult;
  missingCache?: boolean;
  error?: string;
}): PanelStatus {
  if (input.error) return "error";
  if (!input.mapping) return "not-linked";
  if (input.compareResult)
    return input.compareResult.passed || input.compareResult.status === "passed"
      ? "compared-passed"
      : "compared-failed";
  if (input.missingCache || !input.mapping.figmaImagePath)
    return "missing-cache";
  return "cached";
}

export async function requestMimicryEndpoint<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...options.headers
    }
  });
  const payload = (await response.json()) as {
    ok: boolean;
    data?: T;
    error?: { message: string };
  };

  if (!response.ok || !payload.ok || payload.data === undefined) {
    throw new Error(payload.error?.message ?? "Mimicry request failed");
  }

  return payload.data;
}

export function buildAssetUrl(assetPath: string | undefined) {
  return assetPath
    ? `/mimicry/asset?path=${encodeURIComponent(assetPath)}`
    : undefined;
}

export function resolveParameterMetadataWarning(input: {
  mapping?: StoryFigmaMapping;
  previewParameters?: MimicryPreviewParameters;
}) {
  const parameters = input.previewParameters;

  if (!parameters || parameters.disabled) return undefined;
  if (!input.mapping) {
    return "Story parameters include Mimicry metadata, but registry mapping is still required.";
  }
  if (
    (parameters.figmaUrl && parameters.figmaUrl !== input.mapping.figmaUrl) ||
    (parameters.nodeId && parameters.nodeId !== input.mapping.nodeId) ||
    (parameters.fileKey && parameters.fileKey !== input.mapping.fileKey)
  ) {
    return "Story parameters differ from registry mapping. Registry remains the source of truth.";
  }
  return undefined;
}

export function toPanelError(error: unknown) {
  return error instanceof Error ? error.message : "Unexpected Mimicry error";
}
