import {
  addons,
  types,
  useStorybookApi,
  useStorybookState
} from "@storybook/manager-api";
import React from "react";

import { MimicryPanel } from "./panel/MimicryPanel.js";

export const addonId = "storybook-addon-mimicry";
export const addonPanelId = `${addonId}/panel`;
export const addonPanelTitle = "Mimicry";

interface StorybookUrlApi {
  getUrlState(): {
    storyId?: string;
  };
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

function MimicryManagerPanel({ active }: { active: boolean }) {
  const api = useStorybookApi() as StorybookUrlApi;
  const state = useStorybookState() as StorybookStateLike;
  const storyId = getActiveStoryId(api, state);

  return React.createElement(MimicryPanel, { active, storyId });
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
