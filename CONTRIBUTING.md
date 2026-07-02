# Contributing

This package follows the repository rules defined in `AGENTS.md`.

## Architecture

`storybook-addon-mimicry` is split into four runtime layers plus shared core logic:

- `src/core/` contains the reusable engine: config loading, registry access, Figma client, screenshot capture, diffing, heatmap generation, cache handling, and error normalization.
- `src/server/` exposes the Storybook middleware surface. In this repository, that responsibility is implemented from `src/preset.ts`, which wires the REST handlers, loads config, and keeps `FIGMA_TOKEN` server-side.
- `src/manager.tsx` and `src/panel/` provide the Storybook addon UI. This layer reads Storybook state and preview parameters, then renders the panel. It must not call Figma APIs directly.
- `src/cli.ts` provides the standalone `mimicry` command line interface. It orchestrates registry, cache, sync, compare, and doctor flows by calling into `src/core/`.

The public entrypoint in `src/index.ts` re-exports the package surface from these layers so the package can stay usable as a standalone npm dependency.

### Runtime Flow

```mermaid
graph TD
    CLI["CLI Binary (bin/mimicry.js)"] --> CLI_Src["CLI Source (src/cli.ts)"]
    CLI_Src --> Core["Shared Core (src/core/)"]
    Panel["Addon Panel UI (src/manager.tsx)"] --> Server["Storybook Middleware (src/preset.ts)"]
    Server --> Core
```

### Layer Rules

- Keep browser-side code free of `FIGMA_TOKEN` and any direct Figma API access.
- Keep shared logic in `src/core/` so both CLI and Storybook middleware can reuse it.
- Keep UI code in `src/manager.tsx` and `src/panel/` focused on state and rendering.
- Keep CLI behavior in `src/cli.ts` focused on command orchestration, not duplicated business logic.
- Preserve the package as a publishable npm module: changes should keep the `src/index.ts` surface coherent.

## Scope

- All changes are made directly within this repository.
- Prefer small, explicit, file-by-file changes.
- Keep the package publishable as a standalone npm package.

## Security And Data Rules

- Never expose `FIGMA_TOKEN` to browser-side code.
- Treat `.mimicry/registry.json` as the source of truth for story-to-Figma mappings.

## Tooling

- Package manager: `npm`
- Build: `npm run build`
- Lint: `npm run lint`
- Typecheck: `npm run typecheck`
- Tests: `npm run test`
- Format: `npm run format`

## Development Workflow

- For spec-driven work, treat the active spec under `.kiro/specs/...` as the source of truth.
- Keep the implementation plan updated only when a task is actually complete.
- Do not mark a task done until implementation, package health, and basic verification are all green.
- If a senior audit reports blockers, resolve those blockers before checking later tasks.
- Do not edit senior audit files such as `.kiro/specs/*/04-audit-checked-tasks.md` while working in a dev role.

## Review And Audit Expectations

- Separate package health from MVP feature completeness when evaluating progress.
- When auditing checked spec tasks, always compare the checklist against the real workspace state.
- Use `git log -1 --stat --decorate` in the relevant implementation directory before deciding whether an audit is still accurate.

## Verification

Run these before handing off substantial changes:

```bash
npm run lint
npm run typecheck
npm run test
```

Use narrower checks only when doing tightly scoped validation during development, but the commands above remain the default verification baseline.

## Commit Workflow

- Husky hooks live in `.husky/`.
- Use the configured Commitizen and Commitlint workflow when preparing commits.
- Keep commit scope and diff size easy to audit.
