/* eslint-disable @typescript-eslint/no-explicit-any */
import { addons } from "@storybook/preview-api";
import React, { useEffect, useState } from "react";

export interface MimicryPreviewParameters {
  storyId?: string;
  figmaUrl?: string;
  fileKey?: string;
  nodeId?: string;
  threshold?: number;
  disabled?: boolean;
  note?: string;
}

export interface MimicryStoryParameters {
  mimicry?: MimicryPreviewParameters;
}

export const parameters = {
  mimicry: {
    disabled: false
  }
} satisfies MimicryStoryParameters;

export function defineMimicryParameters(
  input: MimicryPreviewParameters
): MimicryStoryParameters {
  return {
    mimicry: sanitizeMimicryPreviewParameters(input)
  };
}

export function getMimicryPreviewParameters(
  parametersInput: MimicryStoryParameters | undefined
): MimicryPreviewParameters | undefined {
  return parametersInput?.mimicry
    ? sanitizeMimicryPreviewParameters(parametersInput.mimicry)
    : undefined;
}

function sanitizeMimicryPreviewParameters(
  input: MimicryPreviewParameters
): MimicryPreviewParameters {
  return {
    storyId: optionalString(input.storyId),
    figmaUrl: optionalString(input.figmaUrl),
    fileKey: optionalString(input.fileKey),
    nodeId: optionalString(input.nodeId),
    threshold: optionalNumber(input.threshold),
    disabled: optionalBoolean(input.disabled),
    note: optionalString(input.note)
  };
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function optionalNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function optionalBoolean(value: unknown) {
  return typeof value === "boolean" ? value : undefined;
}

export const decorators = [
  (Story: React.ComponentType<any>, context: any) => {
    const { mimicry } = context.parameters as any;
    const storyId = context.id;

    const [overlay, setOverlay] = useState<{
      opacity: number;
      url: string | null;
    }>({
      opacity: 0,
      url: null
    });

    useEffect(() => {
      if (!mimicry) return;
      const channel = addons.getChannel();
      const handleOverlayUpdate = (data: {
        storyId: string;
        opacity: number;
        baselineUrl: string | null;
      }) => {
        if (data.storyId === storyId) {
          setOverlay({
            opacity: data.opacity,
            url: data.baselineUrl
          });
        }
      };

      channel.on("mimicry/overlay", handleOverlayUpdate);
      return () => {
        channel.off("mimicry/overlay", handleOverlayUpdate);
      };
    }, [storyId, mimicry]);

    if (!mimicry) {
      return React.createElement(
        "div",
        {
          "data-story-root": true,
          style: {
            width: "100%",
            height: "auto",
            overflow: "visible",
            position: "relative"
          }
        },
        React.createElement(Story, null)
      );
    }

    const width = mimicry.width || "100%";
    const height = mimicry.height || "auto";

    return React.createElement(
      "div",
      {
        "data-story-root": true,
        style: {
          width,
          height,
          overflow: "visible",
          position: "relative"
        }
      },
      React.createElement(Story, null),
      overlay.url
        ? React.createElement("img", {
            src: overlay.url,
            alt: "Baseline Design Overlay",
            style: {
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              opacity: overlay.opacity,
              pointerEvents: "none",
              zIndex: 999999
            }
          })
        : null
    );
  },

  (Story: any) => {
    useEffect(() => {
      if (typeof window !== "undefined") {
        (window as any).__MIMICRY_RENDERED__ = true;
      }
    }, []);
    return React.createElement(Story as any, null);
  }
];
