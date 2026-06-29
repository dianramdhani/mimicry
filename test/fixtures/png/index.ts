import path from "node:path";
import { fileURLToPath } from "node:url";

const fixtureDir = path.dirname(fileURLToPath(import.meta.url));

export interface PngFixtureInfo {
  path: string;
  width: number;
  height: number;
  purpose: string;
}

export const pngFixtures = {
  identicalBase: {
    path: path.join(fixtureDir, "identical-base.png"),
    width: 2,
    height: 2,
    purpose: "Identical comparison baseline."
  },
  identicalCopy: {
    path: path.join(fixtureDir, "identical-copy.png"),
    width: 2,
    height: 2,
    purpose: "Byte-for-byte identical copy of the baseline."
  },
  mismatchBase: {
    path: path.join(fixtureDir, "mismatch-base.png"),
    width: 2,
    height: 2,
    purpose: "Baseline for partial mismatch comparisons."
  },
  mismatchVariant: {
    path: path.join(fixtureDir, "mismatch-variant.png"),
    width: 2,
    height: 2,
    purpose: "Same size as mismatch base with one pixel changed."
  },
  alphaBase: {
    path: path.join(fixtureDir, "alpha-base.png"),
    width: 2,
    height: 2,
    purpose: "Transparent pixel baseline for alpha-aware comparisons."
  },
  alphaVariant: {
    path: path.join(fixtureDir, "alpha-variant.png"),
    width: 2,
    height: 2,
    purpose: "Alpha fixture with transparency and color deltas."
  },
  sizeSmall: {
    path: path.join(fixtureDir, "size-small.png"),
    width: 2,
    height: 2,
    purpose: "Smaller image for strict-size mismatch tests."
  },
  sizeLarge: {
    path: path.join(fixtureDir, "size-large.png"),
    width: 3,
    height: 2,
    purpose: "Larger image for strict-size mismatch tests."
  }
} satisfies Record<string, PngFixtureInfo>;
