# storybook-addon-mimicry

Cache-first Storybook addon and CLI for pixel-perfect comparison between Storybook stories and cached Figma PNG exports.

## Status

This package currently contains the task 1 scaffold from the implementation plan:

- TypeScript package skeleton
- `tsup` build configuration
- `vitest` test runner configuration
- publishable package exports
- CLI binary entrypoint

Core functionality such as registry, sync, compare, and addon UI will be added in later tasks.

## Install

```bash
npm install -D storybook-addon-mimicry
```

## Storybook Setup

Add the addon to `.storybook/main.ts`:

```ts
import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.@(ts|tsx|js|jsx|mjs)"],
  addons: ["storybook-addon-mimicry"]
};

export default config;
```

Then provide your Figma token in `.env`:

```env
FIGMA_TOKEN=figd_xxxxxxxxxxxxxxxxx
```

## Local development

```bash
npm install
npm run build
npm run typecheck
npm run test
```

## Environment

Create a `.env` file based on `.env.example`:

```env
FIGMA_TOKEN=figd_xxxxxxxxxxxxxxxxx
```

## Package entrypoints

- `storybook-addon-mimicry`
- `storybook-addon-mimicry/manager`
- `storybook-addon-mimicry/preview`
- `storybook-addon-mimicry/preset`
- `storybook-addon-mimicry/cli`
