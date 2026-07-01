# Contributing

This package follows the repository rules defined in the root `AGENTS.md`.

## Scope

- Keep changes scoped to `mimicry/` unless a task explicitly requires repo-root files.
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
