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
  compareResult?: CompareResult;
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

// Dedicated slider layout — intentionally separate from PreviewCanvas canvas styles.
// Uses clip-path on the Figma image so no height/overflow tricks are needed.
function SliderPreview({
  figmaUrl,
  storyUrl,
  sliderPercentage,
  onSliderChange
}: {
  figmaUrl?: string;
  storyUrl?: string;
  sliderPercentage: number;
  onSliderChange: (v: number) => void;
}) {
  const [zoom, setZoom] = useState(defaultPreviewState.zoom);

  if (!storyUrl || !figmaUrl) {
    return (
      <section aria-label="Mimicry preview canvas" style={styles.canvas}>
        <PreviewEmptyState label="Slider images are not available." />
      </section>
    );
  }

  // clip-path crops Figma from the right: inset(0 right% 0 0)
  const rightClip = 100 - sliderPercentage;

  return (
    <div style={styles.sliderWrapper}>
      {/* stage: story image flows to set natural height; Figma sits on top clipped */}
      {/* ponytail: scale the whole stage so clip-path stays aligned with the divider */}
      <div
        style={{
          ...styles.sliderStage,
          transform: `scale(${zoom})`,
          transformOrigin: "top center"
        }}
      >
        <img
          alt="Story screenshot"
          src={storyUrl}
          style={styles.sliderBaseImage}
        />
        <img
          alt="Figma expected"
          src={figmaUrl}
          style={{
            ...styles.sliderTopImage,
            clipPath: `inset(0 ${rightClip}% 0 0)`
          }}
        />
        <div
          style={{ ...styles.sliderDivider, left: `${sliderPercentage}%` }}
        />
      </div>
      <ZoomControl zoom={zoom} onZoomChange={setZoom} />
      <label style={styles.label}>
        Compare Slider
        <input
          aria-label="Compare slider position"
          max={100}
          min={0}
          onChange={(e) => onSliderChange(Number(e.currentTarget.value))}
          style={styles.sliderInput}
          type="range"
          value={sliderPercentage}
        />
      </label>
    </div>
  );
}

export function PreviewCanvas({
  mode,
  compareResult,
  mapping
}: {
  mode: PreviewMode;
  compareResult?: CompareResult;
  mapping?: StoryFigmaMapping;
}) {
  const [sliderPercentage, setSliderPercentage] = useState(50);
  const [zoom, setZoom] = useState(defaultPreviewState.zoom);
  const [opacity, setOpacity] = useState(defaultPreviewState.overlayOpacity);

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

  // ponytail: imageStyle is per-mode — zoom only applies to modes that render it
  const imageStyle = { ...styles.previewImage, transform: `scale(${zoom})` };

  if (effectiveMode === "diff") {
    return (
      <div style={styles.modeWrapper}>
        <section aria-label="Mimicry preview canvas" style={styles.canvas}>
          {diffUrl ? (
            <img alt="Visual diff" src={diffUrl} style={imageStyle} />
          ) : (
            <PreviewEmptyState label="Diff image is not available." />
          )}
        </section>
        <ZoomControl zoom={zoom} onZoomChange={setZoom} />
      </div>
    );
  }

  if (effectiveMode === "heatmap") {
    return (
      <div style={styles.modeWrapper}>
        <section aria-label="Mimicry preview canvas" style={styles.canvas}>
          {storyUrl && heatmapUrl ? (
            <div style={styles.overlayStage}>
              <img alt="Story screenshot" src={storyUrl} style={imageStyle} />
              <img
                alt="Heatmap overlay"
                src={heatmapUrl}
                style={{ ...imageStyle, ...styles.overlayImage, opacity }}
              />
            </div>
          ) : (
            <PreviewEmptyState label="Heatmap image is not available." />
          )}
        </section>
        <ZoomControl zoom={zoom} onZoomChange={setZoom} />
        <OpacityControl
          label="Heatmap opacity"
          opacity={opacity}
          onOpacityChange={setOpacity}
        />
      </div>
    );
  }

  if (effectiveMode === "overlay") {
    return (
      <div style={styles.modeWrapper}>
        <section aria-label="Mimicry preview canvas" style={styles.canvas}>
          {storyUrl && figmaUrl ? (
            <div style={styles.overlayStage}>
              <img alt="Story screenshot" src={storyUrl} style={imageStyle} />
              <img
                alt="Figma overlay"
                src={figmaUrl}
                style={{ ...imageStyle, ...styles.overlayImage, opacity }}
              />
            </div>
          ) : (
            <PreviewEmptyState label="Overlay images are not available." />
          )}
        </section>
        <ZoomControl zoom={zoom} onZoomChange={setZoom} />
        <OpacityControl
          label="Overlay opacity"
          opacity={opacity}
          onOpacityChange={setOpacity}
        />
      </div>
    );
  }

  if (effectiveMode === "slider") {
    return (
      <SliderPreview
        figmaUrl={figmaUrl}
        storyUrl={storyUrl}
        sliderPercentage={sliderPercentage}
        onSliderChange={setSliderPercentage}
      />
    );
  }

  // side-by-side (default)
  return (
    <div style={styles.modeWrapper}>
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
      <ZoomControl zoom={zoom} onZoomChange={setZoom} />
    </div>
  );
}

function ZoomControl({
  zoom,
  onZoomChange
}: {
  zoom: number;
  onZoomChange: (v: number) => void;
}) {
  return (
    <label style={styles.label}>
      Zoom
      <input
        aria-label="Preview zoom"
        max={2}
        min={0.5}
        onChange={(e) => onZoomChange(Number(e.currentTarget.value))}
        step={0.1}
        style={styles.input}
        type="range"
        value={zoom}
      />
    </label>
  );
}

function OpacityControl({
  label,
  opacity,
  onOpacityChange
}: {
  label: string;
  opacity: number;
  onOpacityChange: (v: number) => void;
}) {
  return (
    <label style={styles.label}>
      {label}
      <input
        aria-label="Opacity"
        max={1}
        min={0}
        onChange={(e) => onOpacityChange(Number(e.currentTarget.value))}
        step={0.05}
        style={styles.input}
        type="range"
        value={opacity}
      />
    </label>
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
  const compareGap =
    compareResult?.similarity !== undefined &&
    compareResult?.threshold !== undefined
      ? Math.abs(compareResult.similarity - compareResult.threshold)
      : undefined;

  return (
    <section aria-label="Mimicry status" style={styles.summary}>
      <div style={styles.statusRow}>
        <strong>{statusLabels[status]}</strong>
        <span style={{ ...styles.badge, ...badgeStyles[status] }}>
          {badgeLabels[status]}
        </span>
      </div>
      <div style={styles.summaryDetails}>
        <div style={styles.summaryField}>
          <span style={styles.summaryLabel}>Story</span>
          <span style={styles.summaryValue}>
            {storyId ?? "No active story selected."}
          </span>
        </div>
        {mapping ? (
          <div style={styles.summaryField}>
            <span style={styles.summaryLabel}>Figma node</span>
            <span style={styles.summaryValue}>{mapping.nodeId}</span>
          </div>
        ) : null}
        {compareResult?.similarity !== undefined ? (
          <div style={styles.summaryField}>
            <span style={styles.summaryLabel}>Similarity</span>
            <span style={styles.summaryValue}>{compareResult.similarity}%</span>
          </div>
        ) : null}
        {compareResult?.threshold !== undefined ? (
          <div style={styles.summaryField}>
            <span style={styles.summaryLabel}>Threshold</span>
            <span style={styles.summaryValue}>{compareResult.threshold}%</span>
          </div>
        ) : null}
        {compareGap !== undefined ? (
          <p style={styles.summaryNote}>
            {compareResult?.status === "passed"
              ? `Above threshold by ${compareGap.toFixed(2)}%`
              : `Below threshold by ${compareGap.toFixed(2)}%`}
          </p>
        ) : null}
      </div>
      {error ? <p style={styles.error}>{error}</p> : null}
    </section>
  );
}

export function LinkForm({
  storyId,
  disabled,
  initialFigmaUrl,
  onSubmit
}: {
  storyId?: string;
  disabled?: boolean;
  initialFigmaUrl?: string;
  onSubmit(figmaUrl: string): void;
}) {
  const [figmaUrl, setFigmaUrl] = useState(initialFigmaUrl ?? "");

  useEffect(() => {
    if (!figmaUrl && initialFigmaUrl) {
      setFigmaUrl(initialFigmaUrl);
    }
  }, [figmaUrl, initialFigmaUrl]);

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
  const [compareThreshold, setCompareThreshold] = useState<number>(
    initialState?.mapping?.threshold ??
      previewParameters?.threshold ??
      initialState?.compareResult?.threshold ??
      98
  );
  const [missingCache, setMissingCache] = useState(false);
  const [loading, setLoading] = useState(Boolean(initialState?.loading));
  const [error, setError] = useState<string | undefined>(initialState?.error);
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

  useEffect(() => {
    setCompareThreshold(
      (current) => mapping?.threshold ?? previewParameters?.threshold ?? current
    );
  }, [mapping?.threshold, previewParameters?.threshold]);

  async function refreshPanelState(currentStoryId: string) {
    setLoading(true);
    setError(undefined);
    try {
      const [registry, status] = await Promise.all([
        requestMimicryEndpoint<RegistryPayload>("/mimicry/registry"),
        requestMimicryEndpoint<StatusPayload>(
          `/mimicry/status?storyId=${encodeURIComponent(currentStoryId)}`
        )
      ]);
      setMapping(registry.registry.stories[currentStoryId]);
      setMissingCache(status.missingCache.includes(currentStoryId));
      setCompareResult(status.compareResult);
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
        initialFigmaUrl={mapping?.figmaUrl}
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
                  body: JSON.stringify({
                    storyId,
                    threshold: compareThreshold
                  }),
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
        mapping={mapping}
        mode={previewMode}
      />

      <div style={styles.advanced}>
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
          Compare threshold
          <input
            aria-label="Compare threshold"
            max={100}
            min={0}
            onChange={(event) =>
              setCompareThreshold(Number(event.currentTarget.value))
            }
            step={0.1}
            style={styles.input}
            type="number"
            value={compareThreshold}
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
      </div>
    </section>
  );
}

const statusLabels: Record<PanelStatus, string> = {
  "not-linked": "Not linked",
  linked: "Linked",
  "missing-cache": "Linked, missing cache",
  cached: "Cached",
  "compared-passed": "Compared, passed",
  "compared-failed": "Compared, below threshold",
  error: "Error"
};

const badgeLabels: Record<PanelStatus, string> = {
  "not-linked": "Not linked",
  linked: "Linked",
  "missing-cache": "Missing cache",
  cached: "Cached",
  "compared-passed": "Passed",
  "compared-failed": "Below threshold",
  error: "Error"
};

const badgeStyles: Record<PanelStatus, React.CSSProperties> = {
  "not-linked": {
    background: "#f3f4f6",
    border: "1px solid #d1d5db",
    color: "#374151"
  },
  linked: {
    background: "#f3f4f6",
    border: "1px solid #d1d5db",
    color: "#374151"
  },
  "missing-cache": {
    background: "#fffbeb",
    border: "1px solid #fcd34d",
    color: "#92400e"
  },
  cached: {
    background: "#f3f4f6",
    border: "1px solid #d1d5db",
    color: "#374151"
  },
  "compared-passed": {
    background: "#ecfdf3",
    border: "1px solid #86efac",
    color: "#166534"
  },
  "compared-failed": {
    background: "#fff7ed",
    border: "1px solid #fdba74",
    color: "#9a3412"
  },
  error: {
    background: "#fef2f2",
    border: "1px solid #fca5a5",
    color: "#b42318"
  }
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
    borderRadius: "999px",
    border: "1px solid transparent",
    fontSize: "12px",
    fontWeight: 600,
    padding: "2px 8px"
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
    color: "#374151",
    margin: "6px 0 0"
  },
  summaryDetails: {
    display: "grid",
    gap: "8px",
    marginTop: "12px"
  },
  summaryField: {
    background: "#f8fafc",
    border: "1px solid #e5e7eb",
    borderRadius: "8px",
    display: "grid",
    gap: "2px",
    padding: "8px 10px"
  },
  summaryLabel: {
    color: "#6b7280",
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase"
  },
  summaryNote: {
    color: "#374151",
    fontSize: "12px",
    fontWeight: 600,
    margin: "2px 0 0"
  },
  summaryValue: {
    color: "#111827",
    fontSize: "13px",
    fontWeight: 600,
    lineHeight: 1.4,
    wordBreak: "break-word"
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
  modeWrapper: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "8px",
    marginTop: "16px"
  },
  sideBySide: {
    display: "grid",
    gap: "12px",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))"
  },
  // slider-specific styles — isolated from the shared canvas layout
  sliderWrapper: {
    border: "1px solid #ddd",
    borderRadius: "6px",
    display: "flex",
    flexDirection: "column" as const,
    gap: "12px",
    marginTop: "16px",
    overflow: "hidden",
    padding: "12px"
  },
  sliderStage: {
    position: "relative" as const,
    width: "100%"
  },
  sliderBaseImage: {
    display: "block",
    height: "auto",
    width: "100%"
  },
  sliderTopImage: {
    display: "block",
    height: "100%",
    left: 0,
    position: "absolute" as const,
    top: 0,
    width: "100%"
  },
  sliderDivider: {
    borderLeft: "2px solid #0052cc",
    bottom: 0,
    position: "absolute" as const,
    top: 0,
    transform: "translateX(-50%)",
    zIndex: 10
  },
  sliderInput: {
    boxSizing: "border-box" as const,
    marginTop: "4px",
    padding: "6px 8px",
    width: "100%"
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
