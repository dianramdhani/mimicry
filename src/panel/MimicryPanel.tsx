import React, { useEffect, useState } from "react";

import type { MimicryPreviewParameters } from "../preview.js";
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
  previewParameters?: MimicryPreviewParameters;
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
const defaultPreviewState = {
  zoom: 1,
  overlayOpacity: 0.5,
  heatmapOpacity: 0.65
};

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

  if (!response.ok || !payload.ok || payload.data === undefined)
    throw new Error(payload.error?.message ?? "Mimicry request failed");

  return payload.data;
}

export function buildAssetUrl(assetPath: string | undefined) {
  return assetPath
    ? `/mimicry/asset?path=${encodeURIComponent(assetPath)}`
    : undefined;
}

export function useAssetUrl(assetPath: string | undefined): string | undefined {
  const [dataUrl, setDataUrl] = useState<string | undefined>(() =>
    typeof window === "undefined" ? buildAssetUrl(assetPath) : undefined
  );

  useEffect(() => {
    setDataUrl(undefined);

    if (!assetPath) return;

    let active = true;

    requestMimicryEndpoint<{ path: string; contentBase64: string }>(
      `/mimicry/asset?path=${encodeURIComponent(assetPath)}`
    )
      .then((data) => {
        if (active) setDataUrl(`data:image/png;base64,${data.contentBase64}`);
      })
      .catch((error) => {
        console.error("Failed to load mimicry asset:", error);
        if (active) setDataUrl(undefined);
      });

    return () => {
      active = false;
    };
  }, [assetPath]);

  return dataUrl;
}

export function resolveParameterMetadataWarning(input: {
  mapping?: StoryFigmaMapping;
  previewParameters?: MimicryPreviewParameters;
}) {
  const parameters = input.previewParameters;

  if (!parameters || parameters.disabled) return undefined;
  if (!input.mapping)
    return "Story parameters include Mimicry metadata, but registry mapping is still required.";
  if (
    (parameters.figmaUrl && parameters.figmaUrl !== input.mapping.figmaUrl) ||
    (parameters.nodeId && parameters.nodeId !== input.mapping.nodeId) ||
    (parameters.fileKey && parameters.fileKey !== input.mapping.fileKey)
  )
    return "Story parameters differ from registry mapping. Registry remains the source of truth.";
  return undefined;
}

export function PreviewCanvas({
  mode,
  compareResult,
  mapping,
  zoom = defaultPreviewState.zoom,
  overlayOpacity = defaultPreviewState.overlayOpacity,
  heatmapOpacity = defaultPreviewState.heatmapOpacity
}: {
  mode: PreviewMode;
  compareResult?: CompareResult;
  mapping?: StoryFigmaMapping;
  zoom?: number;
  overlayOpacity?: number;
  heatmapOpacity?: number;
}) {
  const compareOnlyModes: PreviewMode[] = [
    "diff",
    "heatmap",
    "slider",
    "overlay"
  ];
  // ponytail: fallback — these modes need compareResult; show side-by-side until Compare is run
  const effectiveMode =
    compareOnlyModes.includes(mode) && !compareResult ? "side-by-side" : mode;

  const figmaUrl = useAssetUrl(
    compareResult?.figmaImage ?? mapping?.figmaImagePath
  );
  const storyUrl = useAssetUrl(compareResult?.storyImage);
  const diffUrl = useAssetUrl(compareResult?.diffImage);
  const heatmapUrl = useAssetUrl(compareResult?.heatmapImage);

  const imageStyle = {
    ...styles.previewImage,
    transform: `scale(${zoom})`
  };

  if (effectiveMode === "diff") {
    return (
      <section aria-label="Mimicry preview canvas" style={styles.canvas}>
        {diffUrl ? (
          <img alt="Visual diff" src={diffUrl} style={imageStyle} />
        ) : (
          <PreviewEmptyState label="Diff image is not available." />
        )}
      </section>
    );
  }

  if (effectiveMode === "heatmap") {
    return (
      <section aria-label="Mimicry preview canvas" style={styles.canvas}>
        {storyUrl && heatmapUrl ? (
          <div style={styles.overlayStage}>
            <img alt="Story screenshot" src={storyUrl} style={imageStyle} />
            <img
              alt="Heatmap overlay"
              src={heatmapUrl}
              style={{
                ...imageStyle,
                ...styles.overlayImage,
                opacity: heatmapOpacity
              }}
            />
          </div>
        ) : (
          <PreviewEmptyState label="Heatmap image is not available." />
        )}
      </section>
    );
  }

  if (effectiveMode === "overlay") {
    return (
      <section aria-label="Mimicry preview canvas" style={styles.canvas}>
        {storyUrl && figmaUrl ? (
          <div style={styles.overlayStage}>
            <img alt="Story screenshot" src={storyUrl} style={imageStyle} />
            <img
              alt="Figma overlay"
              src={figmaUrl}
              style={{
                ...imageStyle,
                ...styles.overlayImage,
                opacity: overlayOpacity
              }}
            />
          </div>
        ) : (
          <PreviewEmptyState label="Overlay images are not available." />
        )}
      </section>
    );
  }

  if (effectiveMode === "slider") {
    return (
      <section aria-label="Mimicry preview canvas" style={styles.canvas}>
        {storyUrl && figmaUrl ? (
          <div style={styles.sliderStage}>
            <img alt="Story screenshot" src={storyUrl} style={imageStyle} />
            <div style={styles.sliderBefore}>
              <img alt="Figma before" src={figmaUrl} style={imageStyle} />
            </div>
          </div>
        ) : (
          <PreviewEmptyState label="Slider images are not available." />
        )}
      </section>
    );
  }

  return (
    <section aria-label="Mimicry preview canvas" style={styles.canvas}>
      {figmaUrl || storyUrl ? (
        <div style={styles.sideBySide}>
          {figmaUrl ? (
            <figure style={styles.figure}>
              <img alt="Figma reference" src={figmaUrl} style={imageStyle} />
              <figcaption style={styles.caption}>Figma</figcaption>
            </figure>
          ) : (
            <PreviewEmptyState label="Figma image is not available." />
          )}
          {storyUrl ? (
            <figure style={styles.figure}>
              <img alt="Story screenshot" src={storyUrl} style={imageStyle} />
              <figcaption style={styles.caption}>Story</figcaption>
            </figure>
          ) : (
            <PreviewEmptyState
              label={
                compareResult
                  ? "Story screenshot is not available."
                  : "Run Compare to generate story screenshot."
              }
            />
          )}
        </div>
      ) : (
        <PreviewEmptyState label="Preview images are not available." />
      )}
    </section>
  );
}

function PreviewEmptyState({ label }: { label: string }) {
  return (
    <div aria-label="Mimicry preview empty state" style={styles.emptyPreview}>
      {label}
    </div>
  );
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
  initialState,
  previewParameters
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
  const [zoom, setZoom] = useState(
    initialState?.previewState?.zoom ?? defaultPreviewState.zoom
  );
  const [overlayOpacity, setOverlayOpacity] = useState(
    initialState?.previewState?.overlayOpacity ??
      defaultPreviewState.overlayOpacity
  );
  const [heatmapOpacity, setHeatmapOpacity] = useState(
    initialState?.previewState?.heatmapOpacity ??
      defaultPreviewState.heatmapOpacity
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

  if (!active) return null;

  const status = resolvePanelStatus({
    mapping,
    compareResult,
    missingCache,
    error
  });
  const parameterWarning = resolveParameterMetadataWarning({
    mapping,
    previewParameters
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
            await requestMimicryEndpoint<LinkPayload>("/mimicry/link", {
              body: JSON.stringify({ storyId, figmaUrl, force: true }),
              method: "POST"
            });
            const syncResult = await requestMimicryEndpoint<SyncPayload>(
              "/mimicry/sync",
              {
                body: JSON.stringify({ storyId }),
                method: "POST"
              }
            );
            const synced = syncResult.results.find(
              (item) => item.storyId === storyId
            );
            if (synced?.mapping) {
              setMapping(synced.mapping);
              setMissingCache(false);
            }
            setCompareResult(undefined);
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

      <PreviewCanvas
        compareResult={compareResult}
        heatmapOpacity={heatmapOpacity}
        mapping={mapping}
        mode={previewMode}
        overlayOpacity={overlayOpacity}
        zoom={zoom}
      />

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
        <label style={styles.label}>
          Zoom
          <input
            aria-label="Preview zoom"
            max={2}
            min={0.5}
            onChange={(event) => setZoom(Number(event.currentTarget.value))}
            step={0.1}
            style={styles.input}
            type="range"
            value={zoom}
          />
        </label>
        <label style={styles.label}>
          Overlay opacity
          <input
            aria-label="Overlay opacity"
            max={1}
            min={0}
            onChange={(event) =>
              setOverlayOpacity(Number(event.currentTarget.value))
            }
            step={0.05}
            style={styles.input}
            type="range"
            value={overlayOpacity}
          />
        </label>
        <label style={styles.label}>
          Heatmap opacity
          <input
            aria-label="Heatmap opacity"
            max={1}
            min={0}
            onChange={(event) =>
              setHeatmapOpacity(Number(event.currentTarget.value))
            }
            step={0.05}
            style={styles.input}
            type="range"
            value={heatmapOpacity}
          />
        </label>
        {previewParameters ? (
          <section aria-label="Mimicry story parameter metadata">
            <strong>Story parameters</strong>
            <dl style={styles.metadataList}>
              {previewParameters.figmaUrl ? (
                <>
                  <dt>Figma URL</dt>
                  <dd>{previewParameters.figmaUrl}</dd>
                </>
              ) : null}
              {previewParameters.nodeId ? (
                <>
                  <dt>Node ID</dt>
                  <dd>{previewParameters.nodeId}</dd>
                </>
              ) : null}
              {previewParameters.threshold !== undefined ? (
                <>
                  <dt>Threshold</dt>
                  <dd>{previewParameters.threshold}</dd>
                </>
              ) : null}
              {previewParameters.note ? (
                <>
                  <dt>Note</dt>
                  <dd>{previewParameters.note}</dd>
                </>
              ) : null}
            </dl>
            {parameterWarning ? (
              <p style={styles.warning}>{parameterWarning}</p>
            ) : null}
          </section>
        ) : null}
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
  canvas: {
    border: "1px solid #ddd",
    borderRadius: "6px",
    marginTop: "16px",
    minHeight: "180px",
    overflow: "hidden",
    padding: "12px"
  },
  caption: {
    color: "#555",
    fontSize: "12px",
    marginTop: "6px",
    textAlign: "center"
  },
  emptyPreview: {
    alignItems: "center",
    color: "#555",
    display: "flex",
    minHeight: "156px",
    justifyContent: "center",
    textAlign: "center"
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
  figure: {
    margin: 0,
    minWidth: 0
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
  metadataList: {
    display: "grid",
    gap: "4px",
    gridTemplateColumns: "auto minmax(0, 1fr)",
    margin: "8px 0 0"
  },
  overlayImage: {
    height: "100%",
    left: 0,
    position: "absolute",
    top: 0,
    width: "100%"
  },
  overlayStage: {
    display: "inline-grid",
    placeItems: "center",
    position: "relative"
  },
  panel: {
    boxSizing: "border-box",
    fontFamily: "sans-serif",
    minHeight: "100%",
    padding: "16px"
  },
  previewImage: {
    display: "block",
    height: "auto",
    maxWidth: "100%",
    transformOrigin: "center"
  },
  sideBySide: {
    display: "grid",
    gap: "12px",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))"
  },
  sliderBefore: {
    inset: 0,
    overflow: "hidden",
    position: "absolute",
    width: "50%"
  },
  sliderStage: {
    display: "inline-grid",
    placeItems: "center",
    position: "relative"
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
  },
  warning: {
    color: "#9a6700",
    margin: "8px 0 0"
  }
};
