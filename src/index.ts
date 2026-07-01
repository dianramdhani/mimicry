export const packageName = "storybook-addon-mimicry";

export {
  CacheService,
  resolveSafeAssetPath,
  sanitizeStoryId
} from "./core/cache.js";
export { CompareService } from "./core/compare.js";
export type {
  LoadConfigOptions,
  ResolvedMimicryConfig,
  StoryMimicryConfig
} from "./core/config.js";
export {
  defaultConfig,
  loadConfig,
  resolveConfigPath,
  resolveThreshold
} from "./core/config.js";
export type { DiffOptions, DiffResult } from "./core/diff.js";
export { computeDiff } from "./core/diff.js";
export type {
  MimicryErrorCode,
  NormalizedMimicryError
} from "./core/errors.js";
export {
  MimicryError,
  normalizeError,
  redactSecrets,
  toSafeMessage
} from "./core/errors.js";
export type { FigmaClientOptions } from "./core/figma.js";
export { FigmaClient } from "./core/figma.js";
export { generateHeatmap } from "./core/heatmap.js";
export type { ImageNormalizationResult } from "./core/imageNormalization.js";
export { normalizeImageSize } from "./core/imageNormalization.js";
export type { ParsedFigmaUrl } from "./core/parseFigmaUrl.js";
export { normalizeNodeId, parseFigmaUrl } from "./core/parseFigmaUrl.js";
export { RegistryService } from "./core/registry.js";
export type { ScreenshotOptions } from "./core/screenshot.js";
export { ScreenshotService } from "./core/screenshot.js";
export { SyncService } from "./core/sync.js";
export type {
  MimicryPreviewParameters,
  MimicryStoryParameters
} from "./preview.js";
export {
  defineMimicryParameters,
  getMimicryPreviewParameters
} from "./preview.js";
export type {
  CliOutput,
  CompareAllResult,
  CompareResult,
  ComparisonMode,
  DoctorCheck,
  DoctorInput,
  DoctorResult,
  DoctorStoryCheck,
  ImageSize,
  LinkStoryInput,
  MimicryConfig,
  MimicryRegistry,
  PanelState,
  PreviewMode,
  PreviewState,
  StoryFigmaMapping,
  SyncResult
} from "./types/index.js";
