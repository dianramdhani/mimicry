export interface MimicryPreviewParameters {
  storyId?: string;
  figmaUrl?: string;
  fileKey?: string;
  nodeId?: string;
  threshold?: number;
  disabled?: boolean;
  note?: string;
}

export interface MimicryStoryParameters {
  mimicry?: MimicryPreviewParameters;
}

export const parameters = {
  mimicry: {
    disabled: false
  }
} satisfies MimicryStoryParameters;

export function defineMimicryParameters(
  input: MimicryPreviewParameters
): MimicryStoryParameters {
  return {
    mimicry: sanitizeMimicryPreviewParameters(input)
  };
}

export function getMimicryPreviewParameters(
  parametersInput: MimicryStoryParameters | undefined
): MimicryPreviewParameters | undefined {
  if (!parametersInput?.mimicry) {
    return undefined;
  }

  return sanitizeMimicryPreviewParameters(parametersInput.mimicry);
}

function sanitizeMimicryPreviewParameters(
  input: MimicryPreviewParameters
): MimicryPreviewParameters {
  return {
    storyId: optionalString(input.storyId),
    figmaUrl: optionalString(input.figmaUrl),
    fileKey: optionalString(input.fileKey),
    nodeId: optionalString(input.nodeId),
    threshold: optionalNumber(input.threshold),
    disabled: optionalBoolean(input.disabled),
    note: optionalString(input.note)
  };
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function optionalNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function optionalBoolean(value: unknown) {
  return typeof value === "boolean" ? value : undefined;
}
