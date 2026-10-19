import siteConfig from "../../../site.config";
import { getLlmDocuments } from "#lib/content/manifest.server.js";

export const prerender = true;

export function GET() {
  const pages = getLlmDocuments();
  const output = [
    `# ${siteConfig.title}`,
    "",
    siteConfig.description,
    "",
    ...pages.flatMap((page) => [
      "---",
      "",
      `<!-- Source: ${page.route} -->`,
      "",
      page.body.trim(),
      "",
    ]),
  ].join("\n");

  return new Response(output, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
