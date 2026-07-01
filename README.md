# storybook-addon-mimicry

Cache-first Storybook addon and CLI for pixel-perfect comparison between Storybook stories and cached Figma PNG exports.

## Status

This package now includes the publishable package scaffold plus core CLI, service, and preset work from the active MVP spec.

- Package scaffold and publishable exports
- Registry, cache, sync, compare, and doctor core flows
- CLI commands for `link`, `sync`, `compare`, `doctor`, and `clean`
- REST endpoint handlers for addon-driven actions
- Storybook preset facade with Vite-focused middleware integration

The addon UI and some Storybook integration work are still in progress.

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

Current MVP middleware registration is Vite-focused. Webpack middleware setup is not enabled in the current implementation.

## Local development

```bash
npm install
npm run build
npm run lint
npm run typecheck
npm run test
```

Contributor workflow and project rules are documented in [CONTRIBUTING.md](./CONTRIBUTING.md).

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
