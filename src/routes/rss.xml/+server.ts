import { readFileSync } from "node:fs";
import siteConfig from "../../../site.config";
import type { ImageMap } from "#lib/content/llms.js";
import { getFeedDocuments } from "#lib/content/manifest.server.js";
import { renderFeedHtml } from "#lib/content/rss.js";

export const prerender = true;

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function cdata(value: string) {
  const clean = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  return `<![CDATA[${clean.replaceAll("]]>", "]]]]><![CDATA[>")}]]>`;
}

function absoluteUrl(route: string) {
  return `${siteConfig.productionOrigin}${siteConfig.productionBase.replace(/\/$/, "")}${route}`;
}

function pubDate(value?: string) {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toUTCString();
}

/** `syncAssets()` writes the png → webp map before prerendering starts. */
function imageMap(): ImageMap {
  try {
    return JSON.parse(readFileSync(".temp/images.json", "utf8")) as ImageMap;
  } catch {
    return {};
  }
}

export async function GET() {
  const origin = `${siteConfig.productionOrigin}${siteConfig.productionBase.replace(/\/$/, "")}`;
  const images = imageMap();
  const items = getFeedDocuments();

  // Feed items follow the sidebar order. Every item gets the same date: some
  // readers (Readest) sort by pubDate ascending, which would otherwise push the
  // oldest pages to the top and scramble the reading order.
  const latest = items
    .map((item) => (item.lastUpdated ? new Date(item.lastUpdated).getTime() : Number.NaN))
    .filter((time) => !Number.isNaN(time))
    .sort((a, b) => a - b)
    .at(-1);
  const feedDate = new Date(latest ?? Date.now()).toUTCString();

  const contents = await Promise.all(
    items.map((item) => renderFeedHtml(item.body, { source: item.source, origin, images })),
  );

  const feedUrl = absoluteUrl("/rss.xml");
  const entries = items.flatMap((item, index) => {
    const link = absoluteUrl(item.route);
    const description = item.description ?? `阅读《${item.title}》`;
    return [
      "    <item>",
      `      <title>${escapeXml(item.title)}</title>`,
      `      <link>${escapeXml(link)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `      <description>${escapeXml(description)}</description>`,
      `      <content:encoded>${cdata(contents[index])}</content:encoded>`,
      `      <pubDate>${feedDate}</pubDate>`,
      item.route.startsWith("/skills/") ? "      <category>Agent Skills</category>" : "",
      "    </item>",
    ].filter(Boolean);
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">',
    "  <channel>",
    `    <title>${escapeXml(siteConfig.title)}</title>`,
    `    <link>${escapeXml(absoluteUrl("/"))}</link>`,
    `    <description>${escapeXml(siteConfig.description)}</description>`,
    "    <language>zh-CN</language>",
    `    <lastBuildDate>${feedDate}</lastBuildDate>`,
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
