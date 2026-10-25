import siteConfig from "../../site.config";
import { sidebar } from "#lib/content/manifest.server.js";
import { validateSkillPairs } from "#lib/skills/manifest.server.js";

validateSkillPairs();

export function load() {
  return { site: siteConfig, sidebar };
}
