import siteConfig from "../../site.config";
import { sidebar } from "$lib/content/manifest.server";

export function load() {
  return { site: siteConfig, sidebar };
}
