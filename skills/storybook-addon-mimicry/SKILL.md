# Storybook Addon Mimicry AI Agent Skills

This skill helps AI Coding Assistants automate visual regression comparison tests using Mimicry.

## Workflows

### 1. Run Visual Comparisons

To run visual regression tests for all stories:

```bash
npx mimicry compare --all
```

To compare a specific story:

```bash
npx mimicry compare --story-id "<story-id>"
```

### 2. Synchronize Figma Design Baseline Cache

To sync all design images:

```bash
npx mimicry sync --all
```

### 3. Check for Visual Drift

If there is a visual drift (similarity is less than the threshold):

1. Load and inspect the generated diff image at `.mimicry/cache/<story-id>/diff.png`.
2. Inspect the heatmap overlay image at `.mimicry/cache/<story-id>/heatmap.png`.
3. Apply styling or component fixes to match the design.
4. Run `npx mimicry compare --story-id "<story-id>"` again until similarity reaches the threshold and the task passes.
