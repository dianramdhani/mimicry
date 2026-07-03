import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const targetDir = process.env.INIT_CWD;
if (!targetDir) {
  process.exit(0);
}

// Skip if we are running in the package development directory
const pkgJsonPath = path.join(targetDir, "package.json");
if (fs.existsSync(pkgJsonPath)) {
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
    if (
      pkg.name === "storybook-addon-mimicry" &&
      !targetDir.includes("node_modules")
    ) {
      process.exit(0);
    }
  } catch {
    // Ignore parsing errors
  }
}

const skillsSourceDir = path.resolve(__dirname, "../skills");
const skillsDestDir = path.resolve(targetDir, ".agents/skills/mimicry");

function copyFolderRecursive(source, target) {
  if (!fs.existsSync(source)) return;
  if (!fs.existsSync(target)) {
    fs.mkdirSync(target, { recursive: true });
  }
  const files = fs.readdirSync(source);
  for (const file of files) {
    const curSource = path.join(source, file);
    const curTarget = path.join(target, file);
    if (fs.lstatSync(curSource).isDirectory()) {
      copyFolderRecursive(curSource, curTarget);
    } else {
      fs.copyFileSync(curSource, curTarget);
    }
  }
}

try {
  copyFolderRecursive(skillsSourceDir, skillsDestDir);
} catch (err) {
  console.error("Failed to copy mimicry agent skills:", err);
}
