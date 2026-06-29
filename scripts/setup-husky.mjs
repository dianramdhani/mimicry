import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageDir = dirname(fileURLToPath(import.meta.url));
const projectDir = resolve(packageDir, "..");
const huskyBin = resolve(projectDir, "node_modules/husky/bin.js");

function findGitRoot(startDir) {
  let currentDir = startDir;

  while (true) {
    const gitPath = resolve(currentDir, ".git");

    if (existsSync(gitPath)) {
      const result = spawnSync("git", ["rev-parse", "--show-toplevel"], {
        cwd: currentDir,
        encoding: "utf8"
      });

      if (result.status === 0) {
        return result.stdout.trim();
      }
    }

    const parentDir = dirname(currentDir);
    if (parentDir === currentDir) {
      return null;
    }

    currentDir = parentDir;
  }
}

const gitRoot = findGitRoot(projectDir);

if (!gitRoot) {
  console.log("Skipping Husky install: no valid Git repository found.");
  process.exit(0);
}

const hooksDir = relative(gitRoot, resolve(projectDir, ".husky"));
const install = spawnSync(process.execPath, [huskyBin, hooksDir], {
  cwd: gitRoot,
  stdio: "inherit"
});

process.exit(install.status ?? 1);
