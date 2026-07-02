import { useEffect, useState } from "react";

import type { MimicryPreviewParameters } from "../../preview.js";
import type { PanelState, StoryFigmaMapping } from "../../types/index.js";
import {
  type ComparePayload,
  type LinkPayload,
  type RegistryPayload,
  requestMimicryEndpoint,
  resolvePanelStatus,
  type StatusPayload,
  type SyncPayload,
  toPanelError
} from "../shared.js";

export function usePanelState({
  active = true,
  storyId,
  initialState,
  previewParameters
}: {
  active?: boolean;
  storyId?: string;
  initialState?: Partial<PanelState>;
  previewParameters?: MimicryPreviewParameters;
}) {
  const [mapping, setMapping] = useState<StoryFigmaMapping | undefined>(
    initialState?.mapping
  );
  const [compareResult, setCompareResult] = useState(
    initialState?.compareResult
  );
  const [compareThreshold, setCompareThreshold] = useState(
    initialState?.mapping?.threshold ?? previewParameters?.threshold ?? 98
  );
  const [figmaUrl, setFigmaUrl] = useState(
    initialState?.mapping?.figmaUrl ?? previewParameters?.figmaUrl ?? ""
  );
  const [missingCache, setMissingCache] = useState(false);
  const [loading, setLoading] = useState(Boolean(initialState?.loading));
  const [error, setError] = useState<string | undefined>(initialState?.error);

  useEffect(() => {
    setCompareThreshold(
      mapping?.threshold ?? previewParameters?.threshold ?? 98
    );
  }, [mapping?.threshold, previewParameters?.threshold]);

  useEffect(() => {
    setFigmaUrl(
      (current) =>
        current || mapping?.figmaUrl || previewParameters?.figmaUrl || ""
    );
  }, [mapping?.figmaUrl, previewParameters?.figmaUrl]);

  useEffect(() => {
    if (!active || !storyId) {
      return;
    }
    void refreshPanelState(storyId);
  }, [active, storyId]);

  async function refreshPanelState(currentStoryId: string) {
    setLoading(true);
    setError(undefined);
    try {
      const [registry, status] = await Promise.all([
        requestMimicryEndpoint<RegistryPayload>("/mimicry/registry"),
        requestMimicryEndpoint<StatusPayload>(
          `/mimicry/status?storyId=${encodeURIComponent(currentStoryId)}`
        )
      ]);
      setMapping(registry.registry.stories[currentStoryId]);
      setMissingCache(status.missingCache.includes(currentStoryId));
      setCompareResult(status.compareResult);
    } catch (refreshError) {
      setError(toPanelError(refreshError));
    } finally {
      setLoading(false);
    }
  }

  async function runAction(action: () => Promise<void>) {
    setLoading(true);
    setError(undefined);
    try {
      await action();
    } catch (actionError) {
      setError(toPanelError(actionError));
    } finally {
      setLoading(false);
    }
  }

  function linkStory(nextFigmaUrl: string) {
    return runAction(async () => {
      await requestMimicryEndpoint<LinkPayload>("/mimicry/link", {
        body: JSON.stringify({ storyId, figmaUrl: nextFigmaUrl, force: true }),
        method: "POST"
      });
      const syncResult = await requestMimicryEndpoint<SyncPayload>(
        "/mimicry/sync",
        {
          body: JSON.stringify({ storyId }),
          method: "POST"
        }
      );
      const synced = syncResult.results.find(
        (item) => item.storyId === storyId
      );
      if (synced?.mapping) {
        setMapping(synced.mapping);
        setMissingCache(false);
      }
      setCompareResult(undefined);
    });
  }

  function syncStory() {
    return runAction(async () => {
      const result = await requestMimicryEndpoint<SyncPayload>(
        "/mimicry/sync",
        {
          body: JSON.stringify({ storyId }),
          method: "POST"
        }
      );
      const synced = result.results.find((item) => item.storyId === storyId);
      if (synced?.mapping) {
        setMapping(synced.mapping);
        setMissingCache(false);
      }
    });
  }

  function compareStory() {
    return runAction(async () => {
      const result = await requestMimicryEndpoint<ComparePayload>(
        "/mimicry/compare",
        {
          body: JSON.stringify({
            storyId,
            threshold: compareThreshold
          }),
          method: "POST"
        }
      );
      setCompareResult(result.result);
    });
  }

  const status = resolvePanelStatus({
    mapping,
    compareResult,
    missingCache,
    error
  });

  return {
    compareResult,
    compareThreshold,
    compareStory,
    error,
    figmaUrl,
    linkStory,
    loading,
    mapping,
    missingCache,
    refreshPanelState,
    setCompareThreshold,
    setCompareResult,
    setFigmaUrl,
    setMapping,
    setMissingCache,
    status,
    syncStory
  };
}
