import React, { useEffect, useState } from "react";

import type {
  CompareResult,
  PanelState,
  PreviewMode,
  StoryFigmaMapping,
  SyncResult
} from "../types/index.js";

export interface MimicryPanelProps {
  storyId?: string;
  active?: boolean;
  initialState?: Partial<PanelState>;
}

interface StatusPayload {
  ok: true;
  registryPath: string;
  cacheDir: string;
  storyCount: number;
  missingCache: string[];
}

interface RegistryPayload {
  ok: true;
  registry: {
    stories: Record<string, StoryFigmaMapping>;
  };
}

interface LinkPayload {
  ok: true;
  mapping: StoryFigmaMapping;
  synced: boolean;
}

interface SyncPayload {
  ok: true;
  results: SyncResult[];
}

interface ComparePayload {
  ok: true;
  result: CompareResult;
  storybookUrl: string;
}

type PanelStatus =
  | "not-linked"
  | "linked"
  | "missing-cache"
  | "cached"
  | "compared-passed"
  | "compared-failed"
  | "error";

const previewModeStorageKey = "mimicry.previewMode";
const previewModes: PreviewMode[] = [
  "side-by-side",
  "overlay",
  "slider",
  "diff",
  "heatmap"
];

const defaultPreviewMode: PreviewMode = "side-by-side";

export function loadPreviewModePreference(
  storage: Pick<Storage, "getItem"> | undefined = getLocalStorage()
): PreviewMode {
  const value = storage?.getItem(previewModeStorageKey);
  return previewModes.includes(value as PreviewMode)
    ? (value as PreviewMode)
    : defaultPreviewMode;
}

export function savePreviewModePreference(
  mode: PreviewMode,
  storage: Pick<Storage, "setItem"> | undefined = getLocalStorage()
) {
  storage?.setItem(previewModeStorageKey, mode);
}

export function resolvePanelStatus(input: {
  mapping?: StoryFigmaMapping;
  compareResult?: CompareResult;
  missingCache?: boolean;
  error?: string;
}): PanelStatus {
  if (input.error) {
    return "error";
  }
  if (!input.mapping) {
    return "not-linked";
  }
  if (input.compareResult) {
    return input.compareResult.passed || input.compareResult.status === "passed"
      ? "compared-passed"
      : "compared-failed";
  }
  if (input.missingCache || !input.mapping.figmaImagePath) {
    return "missing-cache";
  }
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

export function StatusSummary({
  status,
  storyId,
  mapping,
  compareResult,
  error
}: {
  status: PanelStatus;
  storyId?: string;
  mapping?: StoryFigmaMapping;
  compareResult?: CompareResult;
  error?: string;
}) {
  return (
    <section aria-label="Mimicry status" style={styles.summary}>
      <div style={styles.statusRow}>
        <strong>{statusLabels[status]}</strong>
        <span style={styles.badge}>{status}</span>
      </div>
      <p style={styles.muted}>
        {storyId ? `Story: ${storyId}` : "No active story selected."}
      </p>
      {mapping ? (
        <p style={styles.muted}>Figma node: {mapping.nodeId}</p>
      ) : null}
      {compareResult?.similarity !== undefined ? (
        <p style={styles.muted}>Similarity: {compareResult.similarity}%</p>
      ) : null}
      {error ? <p style={styles.error}>{error}</p> : null}
    </section>
  );
}

export function LinkForm({
  storyId,
  disabled,
  onSubmit
}: {
  storyId?: string;
  disabled?: boolean;
  onSubmit(figmaUrl: string): void;
}) {
  const [figmaUrl, setFigmaUrl] = useState("");

  return (
    <form
      aria-label="Link story to Figma"
      style={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (figmaUrl.trim()) {
          onSubmit(figmaUrl.trim());
        }
      }}
    >
      <label style={styles.label}>
        Figma URL
        <input
          aria-label="Figma URL"
          disabled={disabled || !storyId}
          onChange={(event) => setFigmaUrl(event.currentTarget.value)}
          placeholder="https://www.figma.com/design/..."
          style={styles.input}
          type="url"
          value={figmaUrl}
        />
      </label>
      <button disabled={disabled || !storyId || !figmaUrl.trim()} type="submit">
        Link
      </button>
    </form>
  );
}

export function MimicryPanel({
  storyId,
  active = true,
  initialState
}: MimicryPanelProps) {
  const [mapping, setMapping] = useState<StoryFigmaMapping | undefined>(
    initialState?.mapping
  );
  const [compareResult, setCompareResult] = useState<CompareResult | undefined>(
    initialState?.compareResult
  );
  const [missingCache, setMissingCache] = useState(false);
  const [loading, setLoading] = useState(Boolean(initialState?.loading));
  const [error, setError] = useState<string | undefined>(initialState?.error);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>(() =>
    initialState?.previewState?.mode
      ? initialState.previewState.mode
      : loadPreviewModePreference()
  );

  useEffect(() => {
    if (!active || !storyId) {
      return;
    }
    void refreshPanelState(storyId);
  }, [active, storyId]);

  async function refreshPanelState(currentStoryId: string) {
    setLoading(true);
    setError(undefined);
    try {
      const [registry, status] = await Promise.all([
        requestMimicryEndpoint<RegistryPayload>("/mimicry/registry"),
        requestMimicryEndpoint<StatusPayload>("/mimicry/status")
      ]);
      setMapping(registry.registry.stories[currentStoryId]);
      setMissingCache(status.missingCache.includes(currentStoryId));
    } catch (refreshError) {
      setError(toPanelError(refreshError));
    } finally {
      setLoading(false);
    }
  }

  async function runAction(action: () => Promise<void>) {
    setLoading(true);
    setError(undefined);
    try {
      await action();
    } catch (actionError) {
      setError(toPanelError(actionError));
    } finally {
      setLoading(false);
    }
  }

  function updatePreviewMode(mode: PreviewMode) {
    setPreviewMode(mode);
    savePreviewModePreference(mode);
  }

  if (!active) {
    return null;
  }

  const status = resolvePanelStatus({
    mapping,
    compareResult,
    missingCache,
    error
  });

  return (
    <section aria-label="Mimicry visual comparison panel" style={styles.panel}>
      <header style={styles.header}>
        <h2 style={styles.title}>Mimicry</h2>
        {loading ? <span style={styles.loading}>Loading</span> : null}
      </header>

      <StatusSummary
        compareResult={compareResult}
        error={error}
        mapping={mapping}
        status={status}
        storyId={storyId}
      />

      <LinkForm
        disabled={loading}
        onSubmit={(figmaUrl) =>
          void runAction(async () => {
            const result = await requestMimicryEndpoint<LinkPayload>(
              "/mimicry/link",
              {
                body: JSON.stringify({ storyId, figmaUrl, force: true }),
                method: "POST"
              }
            );
            setMapping(result.mapping);
            setCompareResult(undefined);
            setMissingCache(!result.synced);
          })
        }
        storyId={storyId}
      />

      <div aria-label="Mimicry actions" style={styles.actions}>
        <button
          disabled={loading || !storyId || !mapping}
          onClick={() =>
            void runAction(async () => {
              const result = await requestMimicryEndpoint<SyncPayload>(
                "/mimicry/sync",
                {
                  body: JSON.stringify({ storyId }),
                  method: "POST"
                }
              );
              const synced = result.results.find(
                (item) => item.storyId === storyId
              );
              if (synced?.mapping) {
                setMapping(synced.mapping);
                setMissingCache(false);
              }
            })
          }
          type="button"
        >
          Sync
        </button>
        <button
          disabled={loading || !storyId || !mapping}
          onClick={() =>
            void runAction(async () => {
              const result = await requestMimicryEndpoint<ComparePayload>(
                "/mimicry/compare",
                {
                  body: JSON.stringify({ storyId }),
                  method: "POST"
                }
              );
              setCompareResult(result.result);
            })
          }
          type="button"
        >
          Compare
        </button>
      </div>

      <details
        onToggle={(event) => setAdvancedOpen(event.currentTarget.open)}
        open={advancedOpen}
        style={styles.advanced}
      >
        <summary>Advanced</summary>
        <label style={styles.label}>
          Preview mode
          <select
            aria-label="Preview mode"
            onChange={(event) =>
              updatePreviewMode(event.currentTarget.value as PreviewMode)
            }
            style={styles.input}
            value={previewMode}
          >
            {previewModes.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </select>
        </label>
      </details>
    </section>
  );
}

const statusLabels: Record<PanelStatus, string> = {
  "not-linked": "Not linked",
  linked: "Linked",
  "missing-cache": "Linked, missing cache",
  cached: "Cached",
  "compared-passed": "Compared, passed",
  "compared-failed": "Compared, failed",
  error: "Error"
};

function getLocalStorage() {
  return typeof window === "undefined" ? undefined : window.localStorage;
}

function toPanelError(error: unknown) {
  return error instanceof Error ? error.message : "Unexpected Mimicry error";
}

const styles: Record<string, React.CSSProperties> = {
  actions: {
    display: "flex",
    gap: "8px",
    marginTop: "12px"
  },
  advanced: {
    borderTop: "1px solid #ddd",
    marginTop: "16px",
    paddingTop: "12px"
  },
  badge: {
    background: "#eef2f7",
    borderRadius: "4px",
    fontSize: "12px",
    padding: "2px 6px"
  },
  error: {
    color: "#b42318",
    margin: "8px 0 0"
  },
  form: {
    display: "grid",
    gap: "8px",
    marginTop: "12px"
  },
  header: {
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    marginBottom: "12px"
  },
  input: {
    boxSizing: "border-box",
    marginTop: "4px",
    padding: "6px 8px",
    width: "100%"
  },
  label: {
    display: "grid",
    fontSize: "13px",
    gap: "4px"
  },
  loading: {
    color: "#555",
    fontSize: "12px"
  },
  muted: {
    color: "#555",
    margin: "6px 0 0"
  },
  panel: {
    boxSizing: "border-box",
    fontFamily: "sans-serif",
    minHeight: "100%",
    padding: "16px"
  },
  statusRow: {
    alignItems: "center",
    display: "flex",
    gap: "8px",
    justifyContent: "space-between"
  },
  summary: {
    border: "1px solid #ddd",
    borderRadius: "6px",
    padding: "12px"
  },
  title: {
    fontSize: "16px",
    margin: 0
  }
};
