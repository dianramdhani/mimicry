---
name: storybook-addon-mimicry-flow
description: Use when the user says "lanjut", "continue", or asks to work on a spec under `.kiro/specs/...`. Treat the user-provided spec path as the active context. Always verify the checked-task audit first, fix any remaining gaps in checked tasks, and only then move to the next unchecked task. Commit after each completed Kiro task.
---

Use this flow for the active spec context given by the user.

Typical user phrasing:

- `lanjut`
- `continue`
- `kerjakan spec ini`
- `untuk specs .kiro/specs/...`

Rules:

1. Determine the active spec folder from the user instruction.
2. Read `<spec-folder>/04-audit-checked-tasks.md` if it exists.
3. Read `<spec-folder>/03-implementation-plan-v2.md`.
4. Fix any remaining gap in checked tasks before moving forward.
5. Only then pick the next unchecked task that is unblocked.
6. Update the implementation plan when a task is actually completed.
7. Commit each completed Kiro task.

Boundaries:

- Treat `<spec-folder>/04-audit-checked-tasks.md` as senior-owned.
- Dev may read the audit markdown, but must not edit, rewrite, rescore, or re-interpret it in place.
- Senior may update that audit markdown during the separate `check` flow; this implementation flow must not do it.
- If the audit looks stale or wrong, stop and hand it back to the senior `check` flow instead of modifying the audit file.
