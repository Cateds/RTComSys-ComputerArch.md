import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import siteConfig from "../../../site.config";
import type { DocumentMeta } from "../content/types.js";
import { collectSkillFiles } from "./files.server.js";
import type { SkillInfo } from "./types.js";

const root = process.cwd();
const skillsRoot = path.join(root, "skills");
const contentSkillsRoot = path.join(root, "content", "skills");
const pagePrefix = "skills/";

function repositoryShorthand() {
  const match = /^https?:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(
    siteConfig.repository,
  );
  if (!match) throw new Error(`siteConfig.repository is not a GitHub repository: ${siteConfig.repository}`);
  return `${match[1]}/${match[2]}`;
}

function lastUpdated(name: string) {
  try {
    return (
      execFileSync("git", ["log", "-1", "--format=%cI", "--", `skills/${name}`], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim() || undefined
    );
  } catch {
    return undefined;
  }
}

function readSkill(name: string): SkillInfo {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
    throw new Error(`Skill directory must use a lowercase kebab-case name: ${name}`);
  }

  const directory = path.join(skillsRoot, name);
  const entry = path.join(directory, "SKILL.md");
  if (!existsSync(entry)) {
    throw new Error(`Missing skills/${name}/SKILL.md`);
  }

  const parsed = matter(readFileSync(entry, "utf8"));
  const displayName =
    typeof parsed.data.name === "string" && parsed.data.name.trim()
      ? parsed.data.name.trim()
      : name;
  const agentDescription =
    typeof parsed.data.description === "string" ? parsed.data.description.trim() : "";
  if (!agentDescription) {
    throw new Error(`skills/${name}/SKILL.md needs a non-empty description`);
  }

  const files = collectSkillFiles(directory);
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  const repository = siteConfig.repository.replace(/\/$/, "");
  const siteRoot = `${siteConfig.productionOrigin.replace(/\/$/, "")}${siteConfig.productionBase}`;
  const zipUrl = `${siteRoot}skills/${name}.zip`;

  return {
    name,
    displayName,
    agentDescription,
    files,
    totalSize,
    updated: lastUpdated(name),
    installCommand: `npx skills add ${repositoryShorthand()} --skill ${name}`,
    zipInstallCommand: `npx skills add ${zipUrl}`,
    zipHref: `/skills/${name}.zip`,
    sourceUrl: `${repository}/blob/main/skills/${name}/SKILL.md`,
    treeUrl: `${repository}/tree/main/skills/${name}`,
  };
}

/** Returns the skill bundle paired with a content page under `content/skills/`. */
export function getSkillForDocument(document: DocumentMeta): SkillInfo | undefined {
  if (!document.source.startsWith(pagePrefix)) return undefined;
  const name = document.source.slice(pagePrefix.length).replace(/\.md$/, "");
  if (name === "index") return undefined;
  if (name.includes("/")) {
    throw new Error(`Skill pages must stay flat under content/skills/: ${document.source}`);
  }
  return readSkill(name);
}

/**
 * The page path is the pairing key, so a build fails instead of silently
 * publishing a skill with no introduction page (or the other way round).
 */
export function validateSkillPairs() {
  const pageNames = new Set(
    existsSync(contentSkillsRoot)
      ? readdirSync(contentSkillsRoot, { withFileTypes: true })
          .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
          .map((entry) => entry.name.slice(0, -".md".length))
          .filter((name) => name !== "index")
      : [],
  );
  const skillNames = new Set(
    existsSync(skillsRoot)
      ? readdirSync(skillsRoot, { withFileTypes: true })
          .filter(
            (entry) =>
              entry.isDirectory() && existsSync(path.join(skillsRoot, entry.name, "SKILL.md")),
          )
          .map((entry) => entry.name)
      : [],
  );

  const missingPages = [...skillNames].filter((name) => !pageNames.has(name));
  const missingSkills = [...pageNames].filter((name) => !skillNames.has(name));
  if (missingPages.length || missingSkills.length) {
    const details = [
      ...missingPages.map((name) => `skills/${name}/ has no content/skills/${name}.md`),
      ...missingSkills.map((name) => `content/skills/${name}.md has no skills/${name}/SKILL.md`),
    ];
    throw new Error(`Skill page pairing failed:\n${details.join("\n")}`);
  }

  for (const name of skillNames) readSkill(name);
}
