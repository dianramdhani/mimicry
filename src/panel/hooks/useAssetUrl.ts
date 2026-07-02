import { useEffect, useState } from "react";

import { buildAssetUrl, requestMimicryEndpoint } from "../shared.js";

export function useAssetUrl(assetPath: string | undefined): string | undefined {
  const [dataUrl, setDataUrl] = useState<string | undefined>(() =>
    typeof window === "undefined" ? normalizeAssetUrl(assetPath) : undefined
  );

  useEffect(() => {
    const normalized = normalizeAssetUrl(assetPath);
    if (!normalized) {
      setDataUrl(undefined);
      return;
    }

    let active = true;
    setDataUrl(undefined);

    requestMimicryEndpoint<{ path: string; contentBase64: string }>(normalized)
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

function normalizeAssetUrl(assetPath: string | undefined) {
  if (!assetPath) return undefined;
  if (assetPath.startsWith("data:")) return assetPath;
  if (assetPath.startsWith("http://") || assetPath.startsWith("https://")) {
    try {
      return new URL(assetPath).pathname + new URL(assetPath).search;
    } catch {
      return undefined;
    }
  }
  if (assetPath.startsWith("/mimicry/asset?path=")) return assetPath;
  return buildAssetUrl(assetPath);
}
