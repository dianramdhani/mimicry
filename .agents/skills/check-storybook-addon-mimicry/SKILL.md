---
name: check-storybook-addon-mimicry
description: Use when the user says "check" and has already pointed you, usually as the senior role, to a spec folder under `.kiro/specs/...`. Treat the user-provided spec path as the active context, audit checked tasks from that spec's implementation plan against the real implementation, use the latest Git commit for context, and update the audit markdown when it is stale.
---

# Check Spec Progress

Use this skill when the user wants a senior-style audit of progress for a Kiro spec.

## How to determine context

The active spec context comes from the user instruction, not from this skill.

Typical phrasing from the user:

- `check`
- `sebagai senior untuk specs .kiro/specs/...`
- `cek progress spec ini`

If the user already named a spec folder such as `.kiro/specs/storybook-addon-mimicry`, use that folder as the source of truth.

Within that folder, inspect these files first if they exist:

1. `03-implementation-plan-v2.md`
2. `04-audit-checked-tasks.md`
3. other requirement or design docs needed to judge the checked task accurately

Then inspect the real implementation files in the workspace that correspond to the checked task.

Also inspect Git context from the relevant implementation directory:

- `git log -1 --stat --decorate`
- `git status --short`

If the spec does not clearly map to one implementation directory, infer it from the spec and current repo layout before auditing.

## What `check` means

When the user says `check`, default to this flow:

1. Find the active spec folder from the user context.
2. Identify which tasks are checked in that spec's implementation plan.
3. Compare those checked tasks against the real implementation.
4. Use the latest Git commit to understand the most recent intent and avoid stale conclusions.
5. Cross-check whether the audit markdown is still accurate.
6. If the audit is stale, update it in place.
7. Report:
   - whether the audit is still correct
   - the current score for the checked task(s)
   - blocker or gap that still matters
   - whether the task should remain checked

## Audit rules

- Do not trust the checklist alone.
- Treat the user-provided spec folder as the source of truth.
- Distinguish `scaffold or package health` from `overall feature completeness`.
- Judge the checked task based on its own acceptance intent, not on unrelated unfinished tasks.
- If a prior blocker was fixed by the latest commit, remove or downgrade it.
- Do not leave stale findings in the audit markdown.
- Keep the audit practical, short, concrete, and actionable for the dev role.

## Expected verification

Run only the smallest useful checks for the task being audited.

Examples:

- `npm run test`
- `npm run build`
- targeted runtime checks for built artifacts when relevant
- narrow file reads tied to the checked task

Do not run broad or unrelated verification if the checked task is still scaffold-level.

## Output shape

Keep the answer concise:

- current verdict
- score
- what changed since the last audit
- whether the audit markdown was updated

If you update the audit, say exactly which conclusion changed.
