import type { Meta, StoryObj } from "@storybook/react";

import { AboutSection } from "./AboutSection";

const meta: Meta<typeof AboutSection> = {
  title: "Components/AboutSection",
  component: AboutSection
};

export default meta;
type Story = StoryObj<typeof AboutSection>;

export const Static: Story = {
  parameters: {
    layout: "fullscreen"
  }
};
