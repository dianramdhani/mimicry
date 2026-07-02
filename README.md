# storybook-addon-mimicry

`storybook-addon-mimicry` is a cache-first Storybook addon and CLI utility for pixel-perfect visual regression comparison between Storybook stories and Figma designs.

It enables both human developers and agentic AI systems to test React components against high-fidelity designs by downloading Figma layouts directly to a local, git-ignored cache and comparing them to Storybook browser screenshots.

---

## Key Features

- **Cache-First Design**: Synced Figma exports are cached locally to minimize Figma API token usage, speed up execution, and function offline.
- **Server-Side Token Security**: Figma tokens are kept strictly server-side (stored in `.env` or loaded via environment variables). No Figma API tokens are ever exposed to the client browser.
- **Vite Integration**: Injects a custom Vite middleware to handle dynamic linking, syncing, and comparing straight from the Storybook manager UI panel.
- **AI-Agent Ready**: Provides machine-clean CLI output options (`--json`) and unified exit codes, allowing AI coding assistants to automate visual verification.

---

## Target Platforms & Compatibility

- **Storybook Versions**: Storybook `7.x` and `8.x` are fully supported.
- **Bundler Framework**: Designed for Vite-based Storybook projects. Webpack configurations are unsupported in the current MVP.

---

## Installation

Install the addon as a devDependency in your project:

```bash
npm install -D storybook-addon-mimicry
```

---

## Environment Configuration (`.env`)

Mimicry requires a Figma personal access token to fetch designs. Configure it in a `.env` file at your project root:

```env
FIGMA_TOKEN=figd_YOUR_PERSONAL_ACCESS_TOKEN
```

> [!IMPORTANT]
> To prevent token leakage, the addon does not ship the `FIGMA_TOKEN` to the browser. The token is only read on the Storybook Node.js dev server or via the CLI runner.

---

## Storybook Configuration

### 1. Register the Addon

Add the addon to your `.storybook/main.ts` configurations:

```ts
import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.@(ts|tsx|js|jsx)"],
  addons: ["@storybook/addon-essentials", "storybook-addon-mimicry"]
};

export default config;
```

### 2. Define Story Parameters (Optional)

You can define metadata parameters inside your stories. The `threshold` value becomes the default compare threshold for that story, and the panel UI starts from it:

```tsx
import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "./Button";

const meta: Meta<typeof Button> = {
  title: "Components/Button",
  component: Button,
  parameters: {
    mimicry: {
      threshold: 95, // Set custom minimum similarity percentage (default: 98)
      note: "Header button design mapping"
    }
  }
};
export default meta;
```

---

## Registry & Cache Architecture

Mimicry operates with a local configuration directory:

- **Registry File (`.mimicry/registry.json`)**: Keeps track of the mappings between Storybook story IDs and Figma design nodes.
- **Cache Directory (`.mimicry/cache/`)**: Stores downloaded layout images and output comparison snapshots.

### Registry Schema Example

```json
{
  "version": 1,
  "stories": {
    "components-button--static": {
      "storyId": "components-button--static",
      "figmaUrl": "https://www.figma.com/design/28lxGZvJioI5AvuIg8G1K9/Landing-Page?node-id=1219-11419&m=dev",
      "fileKey": "28lxGZvJioI5AvuIg8G1K9",
      "nodeId": "1219:11419",
      "lastSyncedAt": "2026-07-01T03:39:09.027Z",
      "figmaImagePath": ".mimicry/cache/components-button--static/figma.png",
      "figmaImageHash": "sha256:91752bf5ed...",
      "figmaWidth": 800,
      "figmaHeight": 880,
      "nodeName": "FAQ Section"
    }
  }
}
```

---

## Core Workflows: Sync vs Compare

1. **`sync` (Synchronize design assets)**:
   - Connects to the Figma API using your token.
   - Resolves node coordinates and metadata.
   - Downloads the high-resolution PNG render of the node.
   - Saves it to `.mimicry/cache/<story-id>/figma.png` and updates `.mimicry/registry.json`.

2. **`compare` (Run visual regression tests)**:
   - Launches a headless browser using Playwright.
   - Directs the browser to render the story's preview canvas page.
   - Captures a high-fidelity screenshot of the rendered component.
   - Normalizes image sizes and compares the screenshot against the local Figma cache.
   - Computes structural similarity, producing a similarity percentage, visual differences, and heatmap outputs.
   - Uses a similarity threshold of `98%` by default unless overridden by story parameters, the panel UI, or `--threshold`.
   - When you compare from the panel, the chosen threshold is written back to the registry so later CLI compare runs reuse it.

---

## CLI Usage

Run commands using `npx mimicry` or by preloading your `.env` configuration:

```bash
# Preloading environment variables
node --import=dotenv/config node_modules/.bin/mimicry <command>
```

### Commands

#### 1. Link a Story to Figma

Creates a link between a Storybook story ID and a Figma node URL.

```bash
npx mimicry link --story-id "components-button--static" --figma-url "https://www.figma.com/design/28lxGZvJioI5AvuIg8G1K9?node-id=1219-11419"
```

- `--force`: Overwrite existing registry links.
- `--sync`: Automatically trigger a sync step after linking.

#### 2. Sync Figma Cache

Downloads design images for linked stories.

```bash
npx mimicry sync --story-id "components-button--static"
```

- `--all`: Sync all linked stories registered in `.mimicry/registry.json`.

#### 3. Compare Renders

Runs visual comparison tests.

```bash
npx mimicry compare --story-id "components-button--static"
```

- `--all`: Run comparisons for all registered stories.
- `--storybook-url <url>`: Override default Storybook URL (default: `http://localhost:6006`).
- `--threshold <number>`: Override the similarity threshold for this run. Default: `98` unless a story parameter or the panel UI sets a different value first.
- `--strict-cache`: Fail early if any cached assets are missing.
- `--out <path>`: Write JSON comparison results to file.

#### 4. Run Doctor Check

Diagnose local setup, registry integrity, and Figma connection health.

```bash
npx mimicry doctor --check-figma
```

#### 5. Clean Cache

Deletes cached comparison images.

```bash
npx mimicry clean --story-id "components-button--static"
# Clean all cached images
npx mimicry clean --all
```

---

## AI-Agent Integration

If you are developing inside an autonomous environment or using an AI coding assistant (like Google Antigravity), you can utilize Mimicry to automatically verify visual layouts.

### Workflow for Agents

1. Execute `npx mimicry compare --all --json` to inspect current discrepancies.
2. Read the resulting output JSON.
3. Identify visual drift by loading generated difference heatmap images in `.mimicry/cache/<story-id>/diff.png`.
4. Implement CSS/component adjustments.
5. Re-run comparison until the command exits successfully with code `0`.

---

## Troubleshooting

- **Error: `MISSING_FIGMA_TOKEN`**:
  Make sure `FIGMA_TOKEN` is defined in your environment or local `.env` file.
- **Error: `IMAGE_DIMENSION_MISMATCH`**:
  Figma dimensions differ from the rendered Storybook canvas. Check your layout settings in Storybook or update the Figma node to capture only the relevant component boundaries.
- **Error: `STORYBOOK_NOT_REACHABLE`**:
  Ensure your Storybook dev server is actively running. If running on a port other than `6006`, pass the `--storybook-url` option (e.g., `--storybook-url http://localhost:6012`).
