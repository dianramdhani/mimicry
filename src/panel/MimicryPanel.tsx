import React from "react";

export interface MimicryPanelProps {
  storyId?: string;
  active?: boolean;
}

export function MimicryPanel({ storyId, active = true }: MimicryPanelProps) {
  if (!active) {
    return null;
  }

  return React.createElement(
    "section",
    {
      "aria-label": "Mimicry visual comparison panel",
      style: {
        boxSizing: "border-box",
        minHeight: "100%",
        padding: "16px",
        fontFamily: "sans-serif"
      }
    },
    React.createElement(
      "header",
      { style: { marginBottom: "12px" } },
      React.createElement(
        "h2",
        { style: { fontSize: "16px", margin: 0 } },
        "Mimicry"
      )
    ),
    React.createElement(
      "p",
      { style: { margin: 0, color: "#555" } },
      storyId ? `Active story: ${storyId}` : "No active story selected."
    )
  );
}
