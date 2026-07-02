import { describe, expect, it, vi } from "vitest";

const storybookApiMock = vi.hoisted(() => {
  return {
    add: vi.fn(),
    register: vi.fn((_id: string, callback: () => void) => callback())
  };
});

vi.mock("@storybook/manager-api", () => ({
  addons: storybookApiMock,
  types: {
    PANEL: "panel"
  },
  useStorybookApi: vi.fn(),
  useStorybookState: vi.fn()
}));

describe("manager registration", () => {
  it("registers the Mimicry addon panel", async () => {
    await import("../../src/manager.js");

    expect(storybookApiMock.register).toHaveBeenCalledWith(
      "storybook-addon-mimicry",
      expect.any(Function)
    );
    expect(storybookApiMock.add).toHaveBeenCalledWith(
      "storybook-addon-mimicry/panel",
      expect.objectContaining({
        title: "Mimicry",
        type: "panel",
        render: expect.any(Function)
      })
    );
  });

  it("prefers URL story id and falls back to Storybook state", async () => {
    const { getActiveStoryId } = await import("../../src/manager.js");
    const api = {
      getUrlState: () => ({ storyId: "components-card--default" })
    };

    expect(
      getActiveStoryId(api, { storyId: "components-button--primary" })
    ).toBe("components-card--default");
    expect(getActiveStoryId(api, {})).toBe("components-card--default");
  });

  it("falls back to the current story data when URL and state are empty", async () => {
    const { getActiveStoryId } = await import("../../src/manager.js");
    const api = {
      getUrlState: () => ({}),
      getCurrentStoryData: () => ({ id: "components-button--primary" })
    };

    expect(getActiveStoryId(api, {})).toBe("components-button--primary");
  });

  it("reads active story Mimicry parameters from Storybook API", async () => {
    const { getActiveMimicryParameters } = await import("../../src/manager.js");
    const api = {
      getUrlState: () => ({ storyId: "components-button--primary" }),
      getParameters: (storyId: string) => ({
        mimicry: {
          storyId,
          figmaUrl: "https://www.figma.com/design/file?node-id=1-2",
          nodeId: "1:2"
        }
      })
    };

    expect(
      getActiveMimicryParameters(api, "components-button--primary")
    ).toEqual(
      expect.objectContaining({
        figmaUrl: "https://www.figma.com/design/file?node-id=1-2",
        nodeId: "1:2"
      })
    );
    expect(getActiveMimicryParameters(api, undefined)).toBeUndefined();
  });
});
