import siteConfig from "../../../site.config";
import { getFeedDocuments } from "#lib/content/manifest.server.js";

export const prerender = true;

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function absoluteUrl(route: string) {
  return `${siteConfig.productionOrigin}${siteConfig.productionBase.replace(/\/$/, "")}${route}`;
}

function pubDate(value?: string) {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toUTCString();
}

export function GET() {
  const items = getFeedDocuments()
    .map((item) => ({ ...item, pubDate: pubDate(item.lastUpdated) }))
    .sort((a, b) => (b.lastUpdated ?? "").localeCompare(a.lastUpdated ?? ""));
  const lastBuildDate =
    items.find((item) => item.pubDate)?.pubDate ?? new Date().toUTCString();
  const feedUrl = absoluteUrl("/rss.xml");

  const entries = items.flatMap((item) => {
    const link = absoluteUrl(item.route);
    const description = item.description ?? `阅读《${item.title}》`;
    return [
      "    <item>",
      `      <title>${escapeXml(item.title)}</title>`,
      `      <link>${escapeXml(link)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `      <description>${escapeXml(description)}</description>`,
      item.pubDate ? `      <pubDate>${item.pubDate}</pubDate>` : "",
      item.route.startsWith("/skills/") ? "      <category>Agent Skills</category>" : "",
      "    </item>",
    ].filter(Boolean);
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${escapeXml(siteConfig.title)}</title>`,
    `    <link>${escapeXml(absoluteUrl("/"))}</link>`,
    `    <description>${escapeXml(siteConfig.description)}</description>`,
    "    <language>zh-CN</language>",
    `    <lastBuildDate>${lastBuildDate}</lastBuildDate>`,
    `    <generator>${escapeXml(siteConfig.abbreviation)}</generator>`,
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    ...entries,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");

  return new Response(xml, {
    headers: {
      // `application/xml` lets Firefox/Zen render the feed with its XML viewer
      // instead of handing `application/rss+xml` to a (possibly missing) feed
      // handler or downloading it. The <link rel="alternate"> type is unchanged.
      "content-type": "application/xml; charset=utf-8",
      "content-disposition": 'inline; filename="rss.xml"',
    },
  });
}
