import {
  addons,
  types,
  useStorybookApi,
  useStorybookState
} from "@storybook/manager-api";
import React from "react";

import { MimicryPanel } from "./panel/MimicryPanel.js";
import {
  getMimicryPreviewParameters,
  type MimicryStoryParameters
} from "./preview.js";

export const addonId = "storybook-addon-mimicry";
export const addonPanelId = `${addonId}/panel`;
export const addonPanelTitle = "Mimicry";

interface StorybookUrlApi {
  getUrlState(): {
    storyId?: string;
  };
  getParameters?(storyId: string): MimicryStoryParameters | undefined;
}

interface StorybookStateLike {
  storyId?: string;
}

export function getActiveStoryId(
  api: StorybookUrlApi,
  state: StorybookStateLike
) {
  return state.storyId ?? api.getUrlState().storyId;
}

export function getActiveMimicryParameters(
  api: StorybookUrlApi,
  storyId: string | undefined
) {
  return storyId
    ? getMimicryPreviewParameters(api.getParameters?.(storyId))
    : undefined;
}

function MimicryManagerPanel({ active }: { active: boolean }) {
  const api = useStorybookApi() as StorybookUrlApi;
  const state = useStorybookState() as StorybookStateLike;
  const storyId = getActiveStoryId(api, state);
  const previewParameters = getActiveMimicryParameters(api, storyId);

  return React.createElement(MimicryPanel, {
    active,
    previewParameters,
    storyId
  });
}

export function registerMimicryManagerPanel() {
  addons.register(addonId, () => {
    addons.add(addonPanelId, {
      title: addonPanelTitle,
      type: types.PANEL,
      render: ({ active }: { active?: boolean }) =>
        React.createElement(MimicryManagerPanel, { active: Boolean(active) })
    });
  });
}

registerMimicryManagerPanel();
