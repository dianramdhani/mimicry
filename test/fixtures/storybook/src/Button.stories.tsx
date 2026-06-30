import type { Meta, StoryObj } from "@storybook/react";

import { Button } from "./Button";

const meta: Meta<typeof Button> = {
  title: "Components/Button",
  component: Button
};

export default meta;
type Story = StoryObj<typeof Button>;

// 1. Static component story
export const Static: Story = {
  args: {
    label: "Static Button"
  }
};

// 2. Story with predictable dimensions
export const PredictableDimensions: Story = {
  parameters: {
    layout: "fullscreen"
  },
  args: {
    label: "Fixed Size",
    style: {
      width: "200px",
      height: "50px"
    }
  }
};

// 3. Story with async image/font simulation
export const AsyncSimulation: Story = {
  args: {
    label: "Loaded Async",
    asyncDelay: 500,
    asyncImage: true,
    fontDelay: 700,
    fontFamily: '"Inter", sans-serif'
  }
};

// 4. Story using window.__MIMICRY_READY__
export const MimicryReadyHook: Story = {
  args: {
    label: "Ready Hook",
    asyncDelay: 600,
    asyncImage: true,
    useMimicryReadyHook: true
  }
};
