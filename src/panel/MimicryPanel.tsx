import { addons } from "@storybook/manager-api";
import React, { useEffect, useState } from "react";

import type { MimicryPreviewParameters } from "../preview";
import type { PanelState } from "../types/index";
import { ComparisonModal } from "./ComparisonModal";
import { usePanelState } from "./hooks/usePanelState";
import { usePreviewState } from "./hooks/usePreviewState";
import { LinkForm, PanelActions, PanelAdvancedControls } from "./LinkForm";
import { PreviewCanvas } from "./PreviewCanvas";
import { buildAssetUrl } from "./shared";
import { StatusSummary } from "./StatusSummary";

export interface MimicryPanelProps {
  storyId?: string;
  active?: boolean;
  initialState?: Partial<PanelState>;
  previewParameters?: MimicryPreviewParameters;
}

export { useAssetUrl } from "./hooks/useAssetUrl";
export { LinkForm } from "./LinkForm";
export { PreviewCanvas } from "./PreviewCanvas";
export {
  buildAssetUrl,
  defaultPreviewMode,
  defaultPreviewState,
  loadPreviewModePreference,
  previewModes,
  previewModeStorageKey,
  requestMimicryEndpoint,
  resolvePanelStatus,
  resolveParameterMetadataWarning,
  savePreviewModePreference
} from "./shared";
export { StatusSummary } from "./StatusSummary";

export function MimicryPanel({
  storyId,
  active = true,
  initialState,
  previewParameters
}: MimicryPanelProps) {
  const panel = usePanelState({
    active,
    initialState,
    previewParameters,
    storyId
  });
  const preview = usePreviewState(initialState?.previewState);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [darkTheme, setDarkTheme] = useState(true);

  // Sync state to preview overlay
  useEffect(() => {
    if (storyId) {
      const channel = addons.getChannel();
      const isOverlayActive = preview.previewMode === "overlay";
      channel.emit("mimicry/overlay", {
        storyId,
        opacity: isOverlayActive ? preview.opacity : 0,
        baselineUrl: isOverlayActive
          ? buildAssetUrl(
              panel.compareResult?.figmaImage ?? panel.mapping?.figmaImagePath
            )
          : null
      });
    }
  }, [
    storyId,
    preview.previewMode,
    preview.opacity,
    panel.compareResult,
    panel.mapping
  ]);

  if (!active) return null;

  const figmaImageUrl = buildAssetUrl(
    panel.compareResult?.figmaImage ?? panel.mapping?.figmaImagePath
  );
  const storyImageUrl = buildAssetUrl(panel.compareResult?.storyImage);
  const diffImageUrl = buildAssetUrl(panel.compareResult?.diffImage);
  const heatmapImageUrl = buildAssetUrl(panel.compareResult?.heatmapImage);

  return (
    <section aria-label="Mimicry visual comparison panel" style={styles.panel}>
      <header style={styles.header}>
        <h2 style={styles.title}>Mimicry</h2>
        {panel.loading ? <span style={styles.loading}>Loading</span> : null}
      </header>

      <StatusSummary
        compareResult={panel.compareResult}
        error={panel.error}
        mapping={panel.mapping}
        status={panel.status}
        storyId={storyId}
      />

      <LinkForm
        compareThreshold={panel.compareThreshold}
        disabled={panel.loading}
        figmaUrl={panel.figmaUrl}
        onCompareThresholdChange={panel.setCompareThreshold}
        onFigmaUrlChange={panel.setFigmaUrl}
        onSubmit={(figmaUrl) => void panel.linkStory(figmaUrl)}
        storyId={storyId}
      />

      <PanelActions
        disabled={panel.loading}
        mappingExists={Boolean(panel.mapping)}
        onCompare={() => void panel.compareStory()}
        onSync={() => void panel.syncStory()}
        storyId={storyId}
      />

      <PanelAdvancedControls
        onPreviewModeChange={preview.setPreviewMode}
        previewMode={preview.previewMode}
      />

      <PreviewCanvas
        compareResult={panel.compareResult}
        diffUrl={diffImageUrl}
        figmaUrl={figmaImageUrl}
        heatmapUrl={heatmapImageUrl}
        mode={preview.previewMode}
        opacity={preview.opacity}
        onOpacityChange={preview.setOpacity}
        onSliderChange={preview.setSliderPercentage}
        onZoomChange={preview.setZoom}
        sliderPercentage={preview.sliderPercentage}
        storyUrl={storyImageUrl}
        zoom={preview.zoom}
      />
      <div style={{ marginTop: "8px" }}>
        <button
          disabled={panel.loading || !storyId || !panel.mapping}
          onClick={() => setIsModalOpen(true)}
          type="button"
          style={{ width: "100%", padding: "6px", cursor: "pointer" }}
        >
          Analyze / Fullscreen
        </button>
      </div>

      <ComparisonModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        mode={preview.previewMode}
        setMode={preview.setPreviewMode}
        compareResult={panel.compareResult}
        figmaUrl={figmaImageUrl}
        storyUrl={storyImageUrl}
        diffUrl={diffImageUrl}
        heatmapUrl={heatmapImageUrl}
        zoom={preview.zoom}
        opacity={preview.opacity}
        sliderPercentage={preview.sliderPercentage}
        onZoomChange={preview.setZoom}
        onOpacityChange={preview.setOpacity}
        onSliderChange={preview.setSliderPercentage}
        darkTheme={darkTheme}
        onToggleTheme={() => setDarkTheme(!darkTheme)}
      />
    </section>
  );
}

const styles: Record<string, React.CSSProperties> = {
  header: {
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    marginBottom: "12px"
  },
  loading: {
    color: "#555",
    fontSize: "12px"
  },
  panel: {
    boxSizing: "border-box",
    fontFamily: "sans-serif",
    minHeight: "100%",
    padding: "16px"
  },
  title: {
    fontSize: "16px",
    margin: 0
  }
};
