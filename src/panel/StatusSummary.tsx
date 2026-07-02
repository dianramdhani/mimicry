import React from "react";

import type { CompareResult, StoryFigmaMapping } from "../types";
import type { PanelStatus } from "./types";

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

const styles: Record<string, React.CSSProperties> = {
  badge: {
    borderRadius: "999px",
    border: "1px solid transparent",
    fontSize: "12px",
    fontWeight: 600,
    padding: "2px 8px"
  },
  error: {
    color: "#b42318",
    margin: "8px 0 0"
  },
  summary: {
    border: "1px solid #ddd",
    borderRadius: "6px",
    padding: "12px"
  },
  statusRow: {
    alignItems: "center",
    display: "flex",
    gap: "8px",
    justifyContent: "space-between"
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
  }
};
