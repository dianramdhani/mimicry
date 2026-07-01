# Storybook Middleware Compatibility

Spec: `.kiro/specs/storybook-addon-mimicry`
Task: 25
Date: 2026-06-30

## Sources

- [Storybook preset addon docs](https://storybook.js.org/docs/addons/writing-presets)
- [Storybook addon types](https://storybook.js.org/docs/addons/addon-types)
- [Storybook addon API](https://storybook.js.org/docs/addons/addons-api)
- [Storybook write addon docs](https://storybook.js.org/docs/addons/writing-addons)
- [Storybook Vite builder docs](https://storybook.js.org/docs/builders/vite)
- [Storybook main config docs](https://storybook.js.org/docs/configure)
- [Storybook 8 addon migration guide](https://storybook.js.org/docs/8/addons/addon-migration-guide)

## Decision

For MVP, `mimicry` should expose Storybook integration through a preset-first model and keep middleware registration behind a single version-aware helper.

- The public package entrypoint should remain a preset/addon package, not a direct Storybook runtime patch.
- `src/preset.ts` should be the stable integration surface.
- `registerMimicryMiddleware` should be isolated in a helper that the preset calls.
- Storybook 7 and 8 should both be supported through the same top-level preset contract.
- Version-specific code must stay behind a narrow adapter so addon UI and API code do not depend on Storybook internals directly.

## Concrete Registration Path

- `src/preset.ts` is the only supported Storybook integration entry for the MVP.
- `managerEntries()` and `previewAnnotations()` register the package subpaths used by Storybook manager and preview loading.
- `registerMimicryMiddleware()` resolves the project root, loads server-side config, and wires the REST handlers.
- `viteFinal()` injects a Vite plugin named `storybook-addon-mimicry:middleware` that registers REST handlers through `configureServer(server)` and `server.middlewares`.
- `webpackFinal()` fails fast with a setup error in the MVP instead of pretending to support a path that is not implemented.
- The middleware adapter exposes explicit `get()` and `post()` registration points so the preset can bind handlers without depending on hidden Storybook internals.
- Storybook 7 and 8 both consume the same preset facade, with `storybookVersion` validated to `7` or `8`.

## Why This Works

- Storybook preset addons are the documented way to group `babel`, `webpack`, and addon configuration.
- Storybook 8 removed `@storybook/addons` in favor of the newer manager and preview APIs, so addon code must avoid legacy assumptions.
- Storybook's Vite builder is the recommended path for modern projects, but Storybook still supports both Vite and Webpack frameworks.
- The project should not assume only one builder exists.

## Compatibility Approach

1. Keep all middleware registration logic inside one helper.
2. Accept the project root from the preset context instead of reading it from the browser.
3. Load `.env` and server-side config before registering endpoints.
4. Keep browser-facing code free of `FIGMA_TOKEN`.
5. Isolate builder-specific differences behind small adapter branches:
   - Vite-based Storybook should use the Vite-compatible registration path.
   - Webpack-based Storybook is explicitly unsupported in the MVP.
6. If a builder-specific path is unsupported in MVP, fail with a clear setup error rather than silently degrading.

## MVP Boundaries

- Do not implement Storybook internals monkey-patching.
- Do not couple the manager panel directly to filesystem paths.
- Do not expose server-side Figma credentials in the browser.
- Do not promise unsupported builder combinations beyond the tested preset path.
- Do not implement automatic migration for existing Storybook configs.

## Open Questions Resolved

- How should preset receive project root?
  - Via preset options/config context, not browser runtime.
- How should middleware be registered for Vite?
  - Through the preset-controlled integration path, using Storybook's supported addon/preset extension surface.
- How should middleware be registered for Webpack?
  - Through the same preset facade, with webpack-specific code isolated if needed.
- Should addon UI depend on old `@storybook/addons` APIs?
  - No. Use modern manager/preview APIs for Storybook 8 compatibility.
