import React from "react";

import type { PreviewMode } from "../types";

export function LinkForm({
  storyId,
  disabled,
  figmaUrl,
  onFigmaUrlChange,
  compareThreshold,
  onCompareThresholdChange,
  onSubmit
}: {
  storyId?: string;
  disabled?: boolean;
  figmaUrl: string;
  onFigmaUrlChange(value: string): void;
  compareThreshold: number;
  onCompareThresholdChange(value: number): void;
  onSubmit(figmaUrl: string): void;
}) {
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
          onChange={(event) => onFigmaUrlChange(event.currentTarget.value)}
          placeholder="https://www.figma.com/design/..."
          style={styles.input}
          type="url"
          value={figmaUrl}
        />
      </label>
      <label style={styles.label}>
        Compare threshold
        <input
          aria-label="Compare threshold"
          disabled={disabled || !storyId}
          inputMode="numeric"
          max={100}
          min={0}
          onChange={(event) =>
            onCompareThresholdChange(Number(event.currentTarget.value))
          }
          style={styles.input}
          type="number"
          value={compareThreshold}
        />
      </label>
      <button disabled={disabled || !storyId || !figmaUrl.trim()} type="submit">
        Link
      </button>
    </form>
  );
}

export function PanelActions({
  disabled,
  storyId,
  mappingExists,
  onSync,
  onCompare
}: {
  disabled: boolean;
  storyId?: string;
  mappingExists: boolean;
  onSync(): void;
  onCompare(): void;
}) {
  return (
    <div aria-label="Mimicry actions" style={styles.actions}>
      <button
        disabled={disabled || !storyId || !mappingExists}
        onClick={onSync}
        type="button"
      >
        Sync
      </button>
      <button
        disabled={disabled || !storyId || !mappingExists}
        onClick={onCompare}
        type="button"
      >
        Compare
      </button>
    </div>
  );
}

export function PanelAdvancedControls({
  previewMode,
  onPreviewModeChange
}: {
  previewMode: PreviewMode;
  onPreviewModeChange(value: PreviewMode): void;
}) {
  return (
    <div style={styles.advanced}>
      <label style={styles.label}>
        Preview mode
        <select
          aria-label="Preview mode"
          onChange={(event) =>
            onPreviewModeChange(event.currentTarget.value as PreviewMode)
          }
          style={styles.input}
          value={previewMode}
        >
          <option value="side-by-side">side-by-side</option>
          <option value="overlay">overlay</option>
          <option value="slider">slider</option>
          <option value="diff">diff</option>
          <option value="heatmap">heatmap</option>
        </select>
      </label>
    </div>
  );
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
  form: {
    display: "grid",
    gap: "8px",
    marginTop: "12px"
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
  }
};
