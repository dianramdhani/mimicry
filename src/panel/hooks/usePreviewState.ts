import { useState } from "react";

import type { PreviewState } from "../../types";
import { defaultPreviewState } from "./usePreviewModePreference";
import { usePreviewModePreference } from "./usePreviewModePreference";

export function usePreviewState(initialState?: Partial<PreviewState>) {
  const initialMode = initialState?.mode;
  const { previewMode, setPreviewMode } = usePreviewModePreference(initialMode);
  const [zoom, setZoom] = useState(
    initialState?.zoom ?? defaultPreviewState.zoom
  );
  const [opacity, setOpacity] = useState(
    initialState?.overlayOpacity ?? defaultPreviewState.overlayOpacity
  );
  const [sliderPercentage, setSliderPercentage] = useState(50);

  return {
    opacity,
    previewMode,
    setOpacity,
    setPreviewMode,
    setSliderPercentage,
    setZoom,
    sliderPercentage,
    zoom
  };
}
