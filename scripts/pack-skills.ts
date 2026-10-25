/**
 * Build the downloadable skill bundles.
 *
 * `skills/<name>/` stays the source of truth; `static/skills/<name>.zip` is a
 * build artefact. The archive root is the skill directory itself, so
 * `SKILL.md` sits at the top level where the `skills` CLI expects it.
 *
 * Run standalone with `bun scripts/pack-skills.ts`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { collectSkillFiles } from "../src/lib/skills/files.server.js";

const skillsDir = "skills";
const outputDir = "static/skills";

export function packSkills() {
  mkdirSync(outputDir, { recursive: true });
  const names = readdirSync(skillsDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && existsSync(path.join(skillsDir, entry.name, "SKILL.md")),
    )
    .map((entry) => entry.name)
    .sort();

  const expected = new Set(names.map((name) => `${name}.zip`));
  for (const file of readdirSync(outputDir)) {
    if (file.endsWith(".zip") && !expected.has(file)) {
      rmSync(path.join(outputDir, file), { force: true });
    }
  }

  for (const name of names) {
    const source = path.resolve(skillsDir, name);
    const target = path.resolve(outputDir, `${name}.zip`);
    const files = collectSkillFiles(source).map((file) => file.path);
    if (!files.includes("SKILL.md")) {
      throw new Error(`skills/${name}/SKILL.md is missing from the publishable file list`);
    }
    rmSync(target, { force: true });
    execFileSync("zip", ["-X", target, "-@"], {
      cwd: source,
      input: `${files.join("\n")}\n`,
      stdio: ["pipe", "ignore", "inherit"],
    });
  }

  console.log(`[skills] packaged ${names.length} bundle${names.length === 1 ? "" : "s"}`);
}

if ((import.meta as { main?: boolean }).main) {
  packSkills();
}
