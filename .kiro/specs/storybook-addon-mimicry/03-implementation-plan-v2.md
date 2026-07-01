# Implementation Plan v2

Feature: "storybook-addon-mimicry"

## Scope

Build a publishable Storybook addon + CLI package for cache-first Figma-to-Storybook visual comparison.

The MVP includes:

- Storybook addon panel
- Storybook preset + REST middleware
- Registry service
- Cache service
- Figma sync
- CLI commands
- Playwright screenshot pipeline
- Pixel diff
- Heatmap
- JSON output for AI agents
- Tests
- Documentation

---

## Dependency Notes

This implementation plan is ordered to avoid blocking dependencies:

1. Project scaffold and test runner are created first.
2. Shared types and error system come before services.
3. PNG/hash utilities are implemented before registry/cache validation and diff/heatmap.
4. PNG fixtures are created before diff/heatmap tests.
5. Fixture Storybook project is created before screenshot integration tests.
6. Core services are implemented before CLI and UI.
7. Middleware and REST endpoints are implemented before addon panel actions.
8. UI is implemented after server endpoints exist.
9. E2E validation runs last.

---

## Tasks

- [x] 1. Set up package skeleton, build system, and test runner
  - Create TypeScript package structure.
  - Configure "tsconfig.json".
  - Configure "tsup" for dual ESM + CJS output.
  - Configure package exports for "manager", "preview", "preset", and CLI.
  - Add "bin/mimicry.js" entry or equivalent CLI binary output.
  - Configure Vitest as the test runner.
  - Configure test scripts for unit, integration, and e2e tests.
  - Add ".env.example".
  - Add base README with minimal setup.
  - Requirements: 23, 24, 29

- [x] 2. Define shared TypeScript models
  - Create "src/types/index.ts".
  - Define "MimicryConfig".
  - Define "MimicryRegistry".
  - Define "StoryFigmaMapping".
  - Define "CompareResult".
  - Define "CompareAllResult".
  - Define "SyncResult".
  - Define "PreviewMode".
  - Define "PanelState".
  - Include "missing-cache" in "PanelState.status".
  - Define "DoctorInput" with fields: storyId, checkFigma, json, debug.
  - Define "DoctorCheck" with fields: name, ok, message.
  - Define "DoctorStoryCheck" with fields: storyId, checks, ok.
  - Define "DoctorResult" with fields: ok, checks, storyChecks, summary.
  - Requirements: 4, 8, 9, 13, 17, 18, 19, 21, 28

- [x] 3. Add PNG fixture assets for tests
  - Create PNG fixtures for identical images.
  - Create PNG fixtures for partial mismatch.
  - Create PNG fixtures with alpha transparency.
  - Create PNG fixtures with dimension mismatch.
  - Store fixtures in a reusable test fixture directory.
  - Ensure fixture dimensions are documented.
  - Use fixtures later in PNG inspection, diff, heatmap, and strict-size tests.
  - Requirements: 10, 12, 13, 14

- [x] 4. Implement typed error system
  - Create "MimicryError".
  - Define stable error codes.
  - Add safe error message mapping.
  - Ensure token values are never included in error output.
  - Add "--debug" support hook for stack traces later.
  - Write unit tests for error normalization.
  - Requirements: 26, 27

- [x] 5. Implement hash and PNG inspection utilities
  - Implement "sha256File".
  - Implement PNG dimension inspection.
  - Implement PNG read helper.
  - Implement PNG write helper.
  - Use PNG fixtures from Task 3.
  - Write unit tests with fixture PNGs.
  - Requirements: 5, 6, 12

- [x] 6. Implement config loader
  - Load default config.
  - Decide and document config loader strategy for "mimicry.config.ts" (jiti, tsx, or dynamic import with compiled config).
  - Implement selected config loader strategy.
  - Load optional "mimicry.config.ts".
  - Support CLI override merge.
  - Support story-level threshold override shape.
  - Set defaults:
    - "storybookUrl: http://localhost:6006"
    - "threshold: 98"
    - "comparisonMode: strict-size"
    - "registryPath: .mimicry/registry.json"
    - "cacheDir: .mimicry/cache"
    - "screenshotTimeoutMs: 10000"
    - "settleDelayMs: 300"
  - Write unit tests for resolution order: CLI flags > story-level config > config file > defaults.
  - Requirements: 13, 21

- [x] 7. Implement Figma URL parser
  - Parse "/design/{fileKey}" URLs.
  - Parse "/file/{fileKey}" URLs.
  - Parse "/proto/{fileKey}" URLs.
  - Require "node-id".
  - Preserve original URL.
  - Normalize "node-id=1-2" to "1:2".
  - Normalize "node-id=1%3A2" to "1:2".
  - Normalize "node-id=1:2" to "1:2".
  - Write unit tests for valid and invalid URLs.
  - Requirements: 1

- [x] 8. Implement registry service
  - Read ".mimicry/registry.json".
  - Create registry if missing.
  - Preserve "version: 1".
  - Add story mapping.
  - Reject overwrite without "force".
  - Update story mapping.
  - List stories in registry order.
  - Write registry atomically via temp file + rename.
  - Handle malformed registry JSON with actionable error.
  - Avoid exposing raw "JSON.parse" exceptions.
  - Write unit tests for registry behavior.
  - Requirements: 4, 14, 15, 27

- [x] 9. Implement cache service
  - Resolve per-story cache directory.
  - Sanitize story IDs for filesystem paths.
  - Write "figma.png".
  - Write "story.png".
  - Write "diff.png".
  - Write "heatmap.png".
  - Check Figma cache existence.
  - Clean one story cache.
  - Clean all cache.
  - Add safe asset path resolver.
  - Reject absolute paths and ".." traversal.
  - Whitelist allowed asset names: figma.png, story.png, diff.png, heatmap.png.
  - Write unit tests.
  - Requirements: 5, 6, 19

- [x] 10. Implement strict cache validation
  - Fail if "figmaImagePath" missing.
  - Fail if cache file missing.
  - Fail if SHA-256 does not match "figmaImageHash".
  - Fail if actual PNG dimensions differ from registry dimensions.
  - Return actionable errors.
  - Write unit tests for all failure cases.
  - Requirements: 5, 27

- [x] 11. Implement fixture Storybook project
  - Create minimal React Storybook fixture.
  - Add one static component story.
  - Add story with async image/font simulation.
  - Add story using "window.**MIMICRY_READY**".
  - Add story with predictable dimensions.
  - Add fixture npm scripts to run Storybook.
  - Use fixture for Playwright screenshot integration tests.
  - Requirements: 11, 17, 24

- [x] 12. Implement Figma client
  - Read "FIGMA_TOKEN" from environment.
  - Fetch node metadata.
  - Fetch Figma image URL as PNG.
  - Download PNG bytes.
  - Normalize Figma API errors.
  - Implement exponential backoff retry for: 429, 500, 502, 503, 504.
  - Do not retry: 401, 403, 404.
  - Do not expose token in logs or errors.
  - Write unit tests with mocked fetch.
  - Requirements: 2, 3, 15, 25, 26

- [x] 13. Implement sync service
  - Read story mapping from registry.
  - Use Figma client to fetch PNG.
  - Write "figma.png" to cache.
  - Calculate SHA-256 hash.
  - Inspect PNG dimensions.
  - Update registry metadata: lastSyncedAt, figmaImagePath, figmaImageHash, figmaWidth, figmaHeight, nodeName.
  - Preserve old cache on sync failure.
  - Implement "syncStory".
  - Implement serial "syncAll".
  - Return per-story result for "syncAll", including error details for failed stories.
  - Write integration tests with mocked Figma API.
  - Requirements: 2, 6, 15

- [x] 14. Implement screenshot service with Playwright
  - Build Storybook iframe URL: "{storybookUrl}/iframe.html?id={storyId}".
  - Launch browser per story for MVP.
  - Close browser after each story.
  - Integration tests SHALL start fixture Storybook as part of test setup, not assume it is already running.
  - Wait for DOM content loaded.
  - Support "window.**MIMICRY_READY**".
  - Wait for document complete.
  - Wait for fonts.
  - Wait for images under story root.
  - Use Playwright "page.waitForLoadState('networkidle')".
  - Fall back to settle delay if network idle times out.
  - Default settle delay: "300ms".
  - Default timeout: "10000ms".
  - Detect story root in priority order: #storybook-root → #root → [data-testid="storybook-root"] → body.
  - Warn if using "body".
  - Capture only root element.
  - Save "story.png".
  - Write integration tests using fixture Storybook from Task 11.
  - Requirements: 11, 17

- [x] 15. Implement image size normalization
  - Define "ComparisonMode".
  - Implement "strict-size".
  - Fail on dimension mismatch in strict mode.
  - Include Figma/story dimensions in error.
  - Stub or defer "resize-to-figma".
  - Stub or defer "resize-to-story".
  - Write unit tests for strict-size behavior using dimension mismatch fixtures.
  - Requirements: 12, 17

- [x] 16. Implement diff service
  - Add "pixelmatch".
  - Use default pixelmatch options: threshold 0.1, includeAA false.
  - Generate "diff.png".
  - Calculate: diffPixels, totalPixels, mismatchPercentage, similarity.
  - Round similarity to two decimals.
  - Use PNG fixtures from Task 3.
  - Write unit tests with fixture images.
  - Requirements: 12, 13, 14

- [x] 17. Implement heatmap service
  - Read normalized Figma and story PNGs.
  - Composite pixels over white before delta calculation.
  - Calculate RGB delta.
  - Convert delta to intensity.
  - Generate transparent-to-red heatmap.
  - Save "heatmap.png".
  - Use alpha transparency fixture from Task 3.
  - Write unit tests for transparent pixels and intensity behavior.
  - Requirements: 10

- [x] 18. Implement compare service
  - Implement "compareStory".
  - Read registry mapping.
  - Validate missing mapping.
  - Validate missing cache.
  - Run strict-cache validation when enabled.
  - Resolve threshold in this order: CLI flag > story-level mapping threshold > config file threshold > default threshold 98.
  - Capture story screenshot.
  - Normalize image sizes.
  - Generate diff.
  - Generate heatmap.
  - Return "CompareResult".
  - Implement "compareAll" serially.
  - Skip image comparison for "missing-cache".
  - Continue after failures.
  - Preserve registry order.
  - Summarize counts.
  - Write unit and integration tests.
  - Requirements: 5, 12, 13, 17, 18

- [x] 19. Implement CLI foundation
  - Use "commander" for command parsing.
  - Add global options: --config, --json, --quiet, --debug.
  - Add "CliOutput<T>" wrapper.
  - Implement predictable exit code handling.
  - Ensure JSON output in non-interactive mode.
  - Ensure "--debug" enables stack traces for all commands.
  - Ensure default mode hides stack traces.
  - Write tests for invalid arguments and exit codes.
  - Requirements: 22, 23, 27, 30

- [x] 20. Implement CLI "link"
  - Accept "--story-id".
  - Accept "--figma-url".
  - Accept "--force".
  - Accept "--sync".
  - Parse Figma URL.
  - Save mapping to registry.
  - Reject overwrite without "--force".
  - Trigger sync only when "--sync" is provided.
  - Respect global "--debug" behavior.
  - Output JSON result.
  - Write integration tests.
  - Requirements: 1, 4, 14, 30

- [x] 21. Implement CLI "sync"
  - Accept "--story-id".
  - Accept "--all".
  - Reject missing target.
  - Read registry.
  - Sync one story.
  - Sync all stories serially.
  - Output per-story JSON result.
  - Preserve old cache on failure.
  - Respect global "--debug" behavior.
  - Write integration tests with mocked Figma API.
  - Requirements: 2, 15, 30

- [x] 22. Implement CLI "compare"
  - Accept "--story-id".
  - Accept "--all".
  - Reject "--figma-url".
  - Accept "--storybook-url".
  - Accept "--threshold".
  - Accept "--strict-cache".
  - Accept "--out".
  - Compare one story.
  - Compare all stories serially.
  - Output JSON result.
  - Write result file when "--out" is provided.
  - Return exit code "0" if passed.
  - Return exit code "1" for failed threshold, missing cache, or validation failure.
  - Respect global "--debug" behavior.
  - Write integration tests.
  - Requirements: 5, 17, 18, 22, 23, 30

- [x] 23. Implement CLI "doctor"
  - Add "DoctorService".
  - Check registry existence.
  - Check "FIGMA_TOKEN" presence.
  - Check missing cache per story.
  - Check hash validity when strict cache is enabled.
  - Check dimensions when strict cache is enabled.
  - Add "--check-figma" option.
  - Do not call Figma API unless "--check-figma" is passed.
  - Output JSON with "--json".
  - Respect global "--debug" behavior.
  - Write tests.
  - Requirements: 18, 22, 23, 27

- [x] 24. Implement CLI "clean"
  - Accept "--story-id".
  - Accept "--all".
  - Reject unsafe empty target behavior.
  - Clean one story cache.
  - Clean all cache.
  - Never delete registry.
  - Output deleted paths.
  - Respect global "--debug" behavior.
  - Write tests.
  - Requirements: 6, 19, 30

- [x] 25. Research and document Storybook middleware compatibility
  - Research Storybook "7.x" middleware registration options.
  - Research Storybook "8.x" middleware registration options.
  - Document chosen compatibility approach before coding middleware.
  - Decide how preset receives project root.
  - Decide how middleware is registered for Vite-based Storybook.
  - Decide how middleware is registered for Webpack-based Storybook, if supported.
  - Document any unsupported edge cases for MVP.
  - Requirements: 3, 7, 23, 24, 25

- [x] 26. Implement Storybook preset and middleware compatibility layer
  - Add "src/preset.ts".
  - Add "registerMimicryMiddleware".
  - Support Storybook "7.x" and "8.x" target based on Task 25 research.
  - Keep version-specific code isolated.
  - Register REST endpoints.
  - Ensure middleware can access project root.
  - Ensure middleware reads ".env".
  - Ensure browser responses never include token.
  - Confirm CORS behavior between Storybook manager panel and middleware endpoints.
  - Write integration tests for middleware registration where feasible.
  - Requirements: 3, 7, 23, 24, 25, 26

- [x] 27. Implement REST endpoint handlers
  - Implement "GET /mimicry/status".
  - Implement "POST /mimicry/link".
  - Implement "POST /mimicry/sync".
  - Implement "POST /mimicry/compare".
  - Implement "GET /mimicry/asset".
  - Implement "GET /mimicry/registry".
  - Validate request bodies.
  - Return safe errors.
  - Reject unsafe asset paths.
  - Ensure "POST /compare" runs server-side Playwright compare flow.
  - Ensure "POST /compare" uses configured "storybookUrl".
  - Ensure "POST /compare" returns actionable setup error when Storybook is unreachable.
  - Add middleware tests.
  - Requirements: 7, 25, 26, 27

- [x] 28. Implement addon manager panel registration
  - Add "src/manager.tsx".
  - Register addon panel.
  - Read active story id from Storybook manager API.
  - Render "MimicryPanel".
  - Ensure panel updates when story changes.
  - Requirements: 7, 8, 23

- [x] 29. Implement addon panel UI
  - Implement "StatusSummary".
  - Implement "LinkForm".
  - Implement primary action buttons: Link, Sync, Compare.
  - Wire actions to REST endpoints.
  - Show loading state during async REST operations.
  - Implement advanced collapsible section.
  - Implement minimal wireframe states: not linked, linked missing cache, cached, compared passed, compared failed.
  - Store preview mode preference in "localStorage".
  - Write component tests.
  - Requirements: 7, 8, 31

- [x] 30. Implement preview canvas modes
  - Implement side-by-side mode.
  - Implement overlay mode using story screenshot.
  - Implement before/after slider mode.
  - Implement diff mode.
  - Implement heatmap mode defaulting to over story.
  - Show empty state when diff or heatmap is missing.
  - Support zoom and opacity from preview state.
  - Keep advanced controls hidden by default.
  - Serve preview images via "GET /mimicry/asset", not direct filesystem paths.
  - Use asset endpoint URLs as "<img src>".
  - Write component tests.
  - Requirements: 8, 9, 10

- [x] 31. Implement preview annotation
  - Add minimal "src/preview.ts".
  - Expose optional parameter metadata shape.
  - Do not perform comparison from preview.
  - Do not call Figma API.
  - Do not expose token.
  - Support future story parameter helper usage.
  - Requirements: 21, 25

- [x] 32. Add Storybook parameters helper behavior
  - Read optional "parameters.mimicry".
  - Treat parameters as helper metadata only.
  - Ensure registry remains source of truth.
  - Optionally show import-to-registry action if MVP time allows.
  - Optionally show registry/parameter mismatch warning in advanced UI.
  - Write tests for read-only behavior.
  - Requirements: 21

- [x] 33. Add middleware E2E tests
  - Verify panel endpoints work in fixture Storybook.
  - Verify "POST /compare" returns setup error when Storybook URL is unreachable.
  - Verify asset endpoint serves cache image.
  - Verify asset endpoint rejects path traversal.
  - Verify token is never returned in response.
  - Requirements: 7, 25, 26, 27

- [x] 34. Add CLI E2E tests
  - Run "link".
  - Run mocked "sync".
  - Mock Figma API at HTTP boundary consistently with sync service integration tests.
  - Run "compare --story-id".
  - Run "compare --all".
  - Validate JSON schema.
  - Validate exit codes.
  - Validate generated files: story.png, diff.png, heatmap.png.
  - Requirements: 14, 15, 17, 18, 22, 23

- [x] 35. Add documentation
  - Document install steps.
  - Document ".env".
  - Document Storybook config.
  - Document registry.
  - Document cache-first behavior.
  - Document sync vs compare.
  - Document CLI commands.
  - Document AI-agent usage.
  - Document Storybook version target "7.x" and "8.x".
  - Document middleware compatibility limitations.
  - Document troubleshooting.
  - Requirements: 23, 24, 25, 26, 27, 30

- [x] 36. Final integration validation
  - Build package.
  - Run unit tests.
  - Run integration tests.
  - Run E2E tests.
  - Install package into fixture Storybook.
  - Verify addon panel appears.
  - Verify link → sync → compare flow.
  - Verify CLI compare works.
  - Verify "compare --all" runs serially.
  - Verify missing cache is skipped but counted as hard failure.
  - Verify no Figma API call happens during compare.
  - Verify asset preview uses middleware endpoint.
  - Verify package output is publishable.
  - Requirements: 29, 32

---

## Task Execution Notes

- Implement tasks in order.
- Do not start UI before core registry/cache/config services exist.
- Do not implement Figma sync before token security and safe error handling exist.
- Do not implement compare before screenshot and strict-size behavior exist.
- Do not implement middleware before researching Storybook 7 vs 8 registration strategy.
- Keep "resize-to-figma" and "resize-to-story" as post-MVP unless explicitly requested.
- Keep "compare --all" serial for MVP.
- Keep browser launch per story for MVP.
- Keep Storybook parameters optional and read-only unless import-to-registry is explicitly prioritized.
- Keep preview image loading routed through the asset endpoint, never filesystem paths.
- Do not execute implementation tasks until this plan is approved.
