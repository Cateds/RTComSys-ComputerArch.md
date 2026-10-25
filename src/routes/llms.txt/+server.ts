import siteConfig from "../../../site.config";
import { getLlmDocuments } from "#lib/content/manifest.server.js";

export const prerender = true;

export function GET() {
  const origin = `${siteConfig.productionOrigin}${siteConfig.productionBase.replace(/\/$/, "")}`;
  const pages = getLlmDocuments();
  const notes = pages.filter((page) => !page.route.startsWith("/skills/"));
  const skills = pages.filter((page) => page.route.startsWith("/skills/"));
  const output = [
    `# ${siteConfig.title}`,
    "",
    `> ${siteConfig.description}`,
    "",
    `Canonical site: ${origin}/`,
    "",
    "## Course notes",
    "",
    ...notes.flatMap((page) => [
      `- [${page.title}](${origin}${page.route})${page.description ? `: ${page.description}` : ""}`,
    ]),
    ...(skills.length
      ? [
          "",
          "## Agent skills",
          "",
          ...skills.flatMap((page) => [
            `- [${page.title}](${origin}${page.route})${page.description ? `: ${page.description}` : ""}`,
          ]),
        ]
      : []),
    "",
  ].join("\n");

  return new Response(output, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
