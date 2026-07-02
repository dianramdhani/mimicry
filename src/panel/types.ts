import type { CompareResult, StoryFigmaMapping, SyncResult } from "../types";

export interface StatusPayload {
  ok: true;
  registryPath: string;
  cacheDir: string;
  storyCount: number;
  missingCache: string[];
  compareResult?: CompareResult;
}

export interface RegistryPayload {
  ok: true;
  registry: {
    stories: Record<string, StoryFigmaMapping>;
  };
}

export interface LinkPayload {
  ok: true;
  mapping: StoryFigmaMapping;
  synced: boolean;
}

export interface SyncPayload {
  ok: true;
  results: SyncResult[];
}

export interface ComparePayload {
  ok: true;
  result: CompareResult;
  storybookUrl: string;
}

export type PanelStatus =
  | "not-linked"
  | "linked"
  | "missing-cache"
  | "cached"
  | "compared-passed"
  | "compared-failed"
  | "error";
