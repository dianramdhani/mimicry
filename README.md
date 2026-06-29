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
