# PNG Fixtures

Reusable PNG assets for Mimicry tests.

## Dimensions

| File                   | Size  | Purpose                                      |
| ---------------------- | ----- | -------------------------------------------- |
| `identical-base.png`   | `2x2` | Identical comparison baseline                |
| `identical-copy.png`   | `2x2` | Exact copy of the baseline                   |
| `mismatch-base.png`    | `2x2` | Baseline for partial mismatch comparisons    |
| `mismatch-variant.png` | `2x2` | One pixel differs from the mismatch baseline |
| `alpha-base.png`       | `2x2` | Transparency baseline                        |
| `alpha-variant.png`    | `2x2` | Transparency and color delta variant         |
| `size-small.png`       | `2x2` | Small image for dimension mismatch tests     |
| `size-large.png`       | `3x2` | Large image for dimension mismatch tests     |

These fixtures are intended for PNG inspection, diff, heatmap, and strict-size tests.
