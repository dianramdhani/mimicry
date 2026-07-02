import React from "react";

import type { CompareResult, PreviewMode } from "../types";
import { useAssetUrl } from "./hooks/useAssetUrl";

export function PreviewCanvas({
  mode,
  compareResult,
  figmaUrl,
  storyUrl,
  diffUrl,
  heatmapUrl,
  zoom,
  opacity,
  sliderPercentage,
  onZoomChange,
  onOpacityChange,
  onSliderChange
}: {
  mode: PreviewMode;
  compareResult?: CompareResult;
  figmaUrl?: string;
  storyUrl?: string;
  diffUrl?: string;
  heatmapUrl?: string;
  zoom: number;
  opacity: number;
  sliderPercentage: number;
  onZoomChange(value: number): void;
  onOpacityChange(value: number): void;
  onSliderChange(value: number): void;
}) {
  const resolvedFigmaUrl = useAssetUrl(figmaUrl);
  const resolvedStoryUrl = useAssetUrl(storyUrl);
  const resolvedDiffUrl = useAssetUrl(diffUrl);
  const resolvedHeatmapUrl = useAssetUrl(heatmapUrl);
  const imageStyle = { ...styles.previewImage, transform: `scale(${zoom})` };

  if (mode === "diff") {
    return (
      <div style={styles.modeWrapper}>
        <section aria-label="Mimicry preview canvas" style={styles.canvas}>
          {resolvedDiffUrl ? (
            <img alt="Visual diff" src={resolvedDiffUrl} style={imageStyle} />
          ) : (
            <PreviewEmptyState label="Diff image is not available." />
          )}
        </section>
        <ZoomControl zoom={zoom} onZoomChange={onZoomChange} />
      </div>
    );
  }

  if (mode === "heatmap") {
    return (
      <div style={styles.modeWrapper}>
        <section aria-label="Mimicry preview canvas" style={styles.canvas}>
          {resolvedStoryUrl && resolvedHeatmapUrl ? (
            <div style={styles.overlayStage}>
              <img
                alt="Story screenshot"
                src={resolvedStoryUrl}
                style={imageStyle}
              />
              <img
                alt="Heatmap overlay"
                src={resolvedHeatmapUrl}
                style={{ ...imageStyle, ...styles.overlayImage, opacity }}
              />
            </div>
          ) : (
            <PreviewEmptyState label="Heatmap image is not available." />
          )}
        </section>
        <ZoomControl zoom={zoom} onZoomChange={onZoomChange} />
        <OpacityControl
          label="Heatmap opacity"
          opacity={opacity}
          onOpacityChange={onOpacityChange}
        />
      </div>
    );
  }

  if (mode === "overlay") {
    return (
      <div style={styles.modeWrapper}>
        <section aria-label="Mimicry preview canvas" style={styles.canvas}>
          {resolvedStoryUrl && resolvedFigmaUrl ? (
            <div style={styles.overlayStage}>
              <img
                alt="Story screenshot"
                src={resolvedStoryUrl}
                style={imageStyle}
              />
              <img
                alt="Figma overlay"
                src={resolvedFigmaUrl}
                style={{ ...imageStyle, ...styles.overlayImage, opacity }}
              />
            </div>
          ) : (
            <PreviewEmptyState label="Overlay images are not available." />
          )}
        </section>
        <ZoomControl zoom={zoom} onZoomChange={onZoomChange} />
        <OpacityControl
          label="Overlay opacity"
          opacity={opacity}
          onOpacityChange={onOpacityChange}
        />
      </div>
    );
  }

  if (mode === "slider") {
    return (
      <SliderPreview
        figmaUrl={resolvedFigmaUrl}
        storyUrl={resolvedStoryUrl}
        sliderPercentage={sliderPercentage}
        onSliderChange={onSliderChange}
        zoom={zoom}
        onZoomChange={onZoomChange}
      />
    );
  }

  return (
    <div style={styles.modeWrapper}>
      <section aria-label="Mimicry preview canvas" style={styles.canvas}>
        {resolvedFigmaUrl || resolvedStoryUrl ? (
          <div style={styles.sideBySide}>
            {resolvedFigmaUrl ? (
              <figure style={styles.figure}>
                <img
                  alt="Figma reference"
                  src={resolvedFigmaUrl}
                  style={imageStyle}
                />
                <figcaption style={styles.caption}>Figma</figcaption>
              </figure>
            ) : (
              <PreviewEmptyState label="Figma image is not available." />
            )}
            {resolvedStoryUrl ? (
              <figure style={styles.figure}>
                <img
                  alt="Story screenshot"
                  src={resolvedStoryUrl}
                  style={imageStyle}
                />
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
      <ZoomControl zoom={zoom} onZoomChange={onZoomChange} />
    </div>
  );
}

function SliderPreview({
  figmaUrl,
  storyUrl,
  sliderPercentage,
  onSliderChange,
  zoom,
  onZoomChange
}: {
  figmaUrl?: string;
  storyUrl?: string;
  sliderPercentage: number;
  onSliderChange: (v: number) => void;
  zoom: number;
  onZoomChange: (v: number) => void;
}) {
  if (!storyUrl || !figmaUrl) {
    return (
      <section aria-label="Mimicry preview canvas" style={styles.canvas}>
        <PreviewEmptyState label="Slider images are not available." />
      </section>
    );
  }

  const rightClip = 100 - sliderPercentage;

  return (
    <div style={styles.sliderWrapper}>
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
      <ZoomControl zoom={zoom} onZoomChange={onZoomChange} />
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

const styles: Record<string, React.CSSProperties> = {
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
  figure: {
    margin: 0,
    minWidth: 0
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
  modeWrapper: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "8px",
    marginTop: "16px"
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
  sliderBaseImage: {
    display: "block",
    height: "auto",
    width: "100%"
  },
  sliderDivider: {
    borderLeft: "2px solid #0052cc",
    bottom: 0,
    position: "absolute",
    top: 0,
    transform: "translateX(-50%)",
    zIndex: 10
  },
  sliderInput: {
    boxSizing: "border-box",
    marginTop: "4px",
    padding: "6px 8px",
    width: "100%"
  },
  sliderStage: {
    position: "relative",
    width: "100%"
  },
  sliderTopImage: {
    display: "block",
    height: "100%",
    left: 0,
    position: "absolute",
    top: 0,
    width: "100%"
  },
  sliderWrapper: {
    border: "1px solid #ddd",
    borderRadius: "6px",
    display: "flex",
    flexDirection: "column" as const,
    gap: "12px",
    marginTop: "16px",
    overflow: "hidden",
    padding: "12px"
  }
};
