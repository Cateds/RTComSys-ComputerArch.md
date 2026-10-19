import siteConfig from "../../../site.config";
import { getLlmDocuments } from "#lib/content/manifest.server.js";

export const prerender = true;

export function GET() {
  const origin = `https://cateds.github.io${siteConfig.productionBase.replace(/\/$/, "")}`;
  const pages = getLlmDocuments();
  const output = [
    `# ${siteConfig.title}`,
    "",
    `> ${siteConfig.description}`,
    "",
    `Canonical site: ${origin}/`,
    "",
    "## Course notes",
    "",
    ...pages.flatMap((page) => [
      `- [${page.title}](${origin}${page.route})${page.description ? `: ${page.description}` : ""}`,
    ]),
    "",
  ].join("\n");

  return new Response(output, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
