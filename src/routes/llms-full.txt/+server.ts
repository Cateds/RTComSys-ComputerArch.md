import { readFileSync } from "node:fs";
import siteConfig from "../../../site.config";
import { rewriteBodyLinks, type ImageMap } from "#lib/content/llms.js";
import { getLlmDocuments } from "#lib/content/manifest.server.js";

export const prerender = true;

/** `syncAssets()` writes the png → webp map before prerendering starts. */
function imageMap(): ImageMap {
  try {
    return JSON.parse(readFileSync(".temp/images.json", "utf8")) as ImageMap;
  } catch {
    return {};
  }
}

export function GET() {
  const origin = `${siteConfig.productionOrigin}${siteConfig.productionBase.replace(/\/$/, "")}`;
  const images = imageMap();
  const pages = getLlmDocuments();
  const output = [
    `# ${siteConfig.title}`,
    "",
    siteConfig.description,
    "",
    ...pages.flatMap((page) => [
      "---",
      "",
      `<!-- Source: ${origin}${page.route} -->`,
      "",
      `# ${page.title}`,
      "",
      rewriteBodyLinks(page.body.replace(/^\s*#\s+[^\n]*(?:\r?\n)+/, "").trim(), {
        source: page.source,
        origin,
        images,
      }),
      "",
    ]),
  ].join("\n");

  return new Response(output, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
