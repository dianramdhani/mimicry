export type ComparisonMode =
  "strict-size" | "resize-to-figma" | "resize-to-story";

export interface ImageSize {
  width: number;
  height: number;
}

export interface StoryFigmaMapping {
  storyId: string;
  figmaUrl: string;
  fileKey: string;
  nodeId: string;
  nodeName?: string;
  lastSyncedAt?: string;
  figmaImagePath?: string;
  figmaImageHash?: string;
  figmaWidth?: number;
  figmaHeight?: number;
  threshold?: number;
  lastCompare?: CompareSnapshot;
}

export interface CompareSnapshot {
  comparedAt: string;
  status: "passed" | "failed" | "missing-cache" | "error";
  similarity?: number;
  passed?: boolean;
  threshold?: number;
  totalPixels?: number;
  diffPixels?: number;
  error?: string;
}

export interface MimicryRegistry {
  version: 1;
  stories: Record<string, StoryFigmaMapping>;
}

export interface LinkStoryInput {
  storyId: string;
  figmaUrl: string;
  force?: boolean;
}

export interface CompareResult {
  storyId: string;
  status: "passed" | "failed" | "missing-cache" | "error";
  similarity?: number;
  passed?: boolean;
  threshold?: number;
  source: "cache";
  figmaImage?: string;
  storyImage?: string;
  diffImage?: string;
  heatmapImage?: string;
  totalPixels?: number;
  diffPixels?: number;
  figmaSize?: ImageSize;
  storySize?: ImageSize;
  error?: string;
}

export interface CompareAllResult {
  mode: "all";
  total: number;
  passed: number;
  failed: number;
  missingCache: number;
  errors: number;
  results: CompareResult[];
}

export interface SyncResult {
  storyId: string;
  status: "synced" | "error";
  mapping?: StoryFigmaMapping;
  error?: string;
}

export type PreviewMode =
  "side-by-side" | "overlay" | "slider" | "diff" | "heatmap";

export interface PreviewState {
  mode: PreviewMode;
  zoom: number;
  overlayOpacity: number;
  offsetX: number;
  offsetY: number;
  heatmapOpacity: number;
  showAdvancedControls: boolean;
}

export interface PanelState {
  storyId: string;
  status:
    "not-linked" | "linked" | "missing-cache" | "cached" | "compared" | "error";
  mapping?: StoryFigmaMapping;
  compareResult?: CompareResult;
  previewState: PreviewState;
  loading: boolean;
  error?: string;
}

export interface MimicryConfig {
  storybookUrl?: string;
  threshold?: number;
  registryPath?: string;
  cacheDir?: string;
  comparisonMode?: ComparisonMode;
  strictCache?: boolean;
  screenshotTimeoutMs?: number;
  settleDelayMs?: number;
  viewport?: ImageSize;
}

export interface DoctorInput {
  storyId?: string;
  checkFigma?: boolean;
  json?: boolean;
  debug?: boolean;
}

export interface DoctorCheck {
  name: string;
  ok: boolean;
  message: string;
}

export interface DoctorStoryCheck {
  storyId: string;
  checks: DoctorCheck[];
  ok: boolean;
}

export interface DoctorResult {
  ok: boolean;
  checks: DoctorCheck[];
  storyChecks: DoctorStoryCheck[];
  summary: string;
}

export interface CliOutput<T> {
  ok: boolean;
  command: string;
  data?: T;
  meta?: Record<string, unknown>;
  error?: {
    code: string;
    message: string;
  };
}

export interface IgnoreRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OverlayEventData {
  storyId: string;
  opacity: number;
  baselineUrl: string | null;
}
