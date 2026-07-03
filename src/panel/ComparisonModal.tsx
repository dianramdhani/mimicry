import React, { useEffect } from "react";

import type { CompareResult, PreviewMode } from "../types";
import { PreviewCanvas } from "./PreviewCanvas";

export interface ComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: PreviewMode;
  setMode: (mode: PreviewMode) => void;
  compareResult?: CompareResult;
  figmaUrl?: string;
  storyUrl?: string;
  diffUrl?: string;
  heatmapUrl?: string;
  zoom: number;
  opacity: number;
  sliderPercentage: number;
  onZoomChange: (value: number) => void;
  onOpacityChange: (value: number) => void;
  onSliderChange: (value: number) => void;
  darkTheme: boolean;
  onToggleTheme: () => void;
}

export function ComparisonModal(props: ComparisonModalProps) {
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onClose();
    };
    if (props.isOpen) {
      document.addEventListener("keydown", handleEscape);
      return () => document.removeEventListener("keydown", handleEscape);
    }
  }, [props.isOpen, props.onClose]);

  if (!props.isOpen) return null;

  const bg = props.darkTheme ? "#1a1a1a" : "#ffffff";
  const fg = props.darkTheme ? "#ffffff" : "#1a1a1a";

  return (
    <div style={{ ...styles.overlay, backgroundColor: bg, color: fg }}>
      <header style={styles.header}>
        <div style={styles.controls}>
          <select
            value={props.mode}
            onChange={(e) => props.setMode(e.target.value as PreviewMode)}
            style={{ ...styles.select, backgroundColor: bg, color: fg }}
          >
            <option value="side-by-side">Side by Side</option>
            <option value="slider">Slider</option>
            <option value="diff">Diff</option>
            <option value="heatmap">Heatmap</option>
            <option value="overlay">Overlay</option>
          </select>
          <button
            onClick={props.onToggleTheme}
            style={{ ...styles.button, backgroundColor: fg, color: bg }}
          >
            {props.darkTheme ? "Light Mode" : "Dark Mode"}
          </button>
        </div>
        <button
          onClick={props.onClose}
          style={{ ...styles.closeButton, color: fg }}
        >
          &times;
        </button>
      </header>

      <div style={styles.content}>
        <PreviewCanvas
          mode={props.mode}
          compareResult={props.compareResult}
          figmaUrl={props.figmaUrl}
          storyUrl={props.storyUrl}
          diffUrl={props.diffUrl}
          heatmapUrl={props.heatmapUrl}
          zoom={props.zoom}
          opacity={props.opacity}
          sliderPercentage={props.sliderPercentage}
          onZoomChange={props.onZoomChange}
          onOpacityChange={props.onOpacityChange}
          onSliderChange={props.onSliderChange}
        />
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99999,
    display: "flex",
    flexDirection: "column",
    overflow: "auto",
    padding: "24px"
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "24px"
  },
  controls: {
    display: "flex",
    gap: "12px",
    alignItems: "center"
  },
  select: {
    padding: "6px 12px",
    borderRadius: "4px",
    border: "1px solid #888"
  },
  button: {
    padding: "6px 12px",
    borderRadius: "4px",
    border: "none",
    cursor: "pointer"
  },
  closeButton: {
    background: "transparent",
    border: "none",
    fontSize: "32px",
    cursor: "pointer",
    lineHeight: 1
  },
  content: {
    flex: 1,
    display: "flex",
    flexDirection: "column"
  }
};
