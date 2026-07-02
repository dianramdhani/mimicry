import { useEffect, useState } from "react";

import type { PreviewMode } from "../../types";

export const previewModeStorageKey = "mimicry.previewMode";
export const previewModes: PreviewMode[] = [
  "side-by-side",
  "overlay",
  "slider",
  "diff",
  "heatmap"
];

export const defaultPreviewMode: PreviewMode = "side-by-side";
export const defaultPreviewState = {
  zoom: 1,
  overlayOpacity: 0.5,
  heatmapOpacity: 0.65
};

export function usePreviewModePreference(
  initialMode?: PreviewMode,
  storage: Pick<Storage, "getItem" | "setItem"> | undefined = getLocalStorage()
) {
  const [previewMode, setPreviewMode] = useState<PreviewMode>(
    () => initialMode ?? loadPreviewModePreference(storage)
  );

  useEffect(() => {
    if (initialMode) {
      setPreviewMode(initialMode);
    }
  }, [initialMode]);

  function updatePreviewMode(mode: PreviewMode) {
    setPreviewMode(mode);
    savePreviewModePreference(mode, storage);
  }

  return {
    previewMode,
    setPreviewMode: updatePreviewMode
  };
}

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

function getLocalStorage() {
  return typeof window === "undefined" ? undefined : window.localStorage;
}
