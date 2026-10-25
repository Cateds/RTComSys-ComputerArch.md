import siteConfig from "../../../site.config";
import { getLlmDocuments } from "#lib/content/manifest.server.js";

export const prerender = true;

export function GET() {
  const origin = `${siteConfig.productionOrigin}${siteConfig.productionBase.replace(/\/$/, "")}`;
  const routes = ["/", ...getLlmDocuments().map((document) => document.route)];
  const urls = [...new Set(routes)]
    .map((route) => `  <url><loc>${origin}${route}</loc></url>`)
    .join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    {
      headers: { "content-type": "application/xml; charset=utf-8" },
    },
  );
}
