import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import type { SkillFile } from "./types.js";

/**
 * Files that must never be published from a skill directory. Hidden entries are
 * skipped separately, so `.env`, `.git`, and editor caches stay out even if
 * someone drops them next to a skill.
 */
const ignoredDirectories = new Set(["node_modules", "__pycache__", "dist", "build", "target"]);

export function collectSkillFiles(directory: string, prefix = ""): SkillFile[] {
  const files: SkillFile[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (ignoredDirectories.has(entry.name)) continue;
      files.push(...collectSkillFiles(fullPath, `${prefix}${entry.name}/`));
      continue;
    }
    // Symlinks are skipped on purpose: a public download must not be able to
    // point outside the skill directory.
    if (!entry.isFile()) continue;
    files.push({ path: `${prefix}${entry.name}`, size: statSync(fullPath).size });
  }
  return files;
}
