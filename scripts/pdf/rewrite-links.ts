import type { ArticleData } from "./build-html.js";
import { SITE_BASE, SITE_URL } from "./config.js";

const BASE_PREFIX = new URL(SITE_URL).pathname.replace(/\/+$/, "");
const ASSET_PATTERN =
  /\.(?:css|js|mjs|png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf|eot|pdf|zip|mp4|webm|txt|xml|json)$/i;

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** 站内 URL → 统一的路由路径，例如 /lectures/lec1/ → /lectures/lec1 */
function toCanonical(raw: string): string {
  let out = raw.split("#")[0].split("?")[0];
  if (BASE_PREFIX && out.startsWith(BASE_PREFIX)) out = out.slice(BASE_PREFIX.length);
  out = out.replace(/\/+$/, "");
  return out ? (out.startsWith("/") ? out : `/${out}`) : "/";
}

function stripBase(pathname: string): string {
  return BASE_PREFIX && pathname.startsWith(BASE_PREFIX)
    ? pathname.slice(BASE_PREFIX.length) || "/"
    : pathname;
}

function joinPath(baseDir: string, relative: string): string {
  const parts = baseDir.split("/").filter(Boolean);
  for (const segment of relative.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") parts.pop();
    else parts.push(segment);
  }
  return `/${parts.join("/")}`;
}

/** 目录页和锚点都写进合并后的 PDF，站外/未收录页面则指回线上站点。 */
export function rewriteInternalLinks(articles: ArticleData[]): ArticleData[] {
  const pathToIndex = new Map<string, number>();
  for (let i = 0; i < articles.length; i++) {
    const canonical = toCanonical(articles[i].path);
    pathToIndex.set(canonical, i);
    pathToIndex.set(`${canonical}/`, i);
  }

  function siteHref(resolved: string, fragment: string): string {
    const path = resolved === "/" ? "/" : `${resolved}/`;
    return `${SITE_BASE}${path}${fragment ? `#${fragment}` : ""}`;
  }

  function resolveHref(rawHref: string, baseDir: string, currentIndex: number): string {
    if (/^(?:https?:|mailto:|data:|tel:|javascript:)/i.test(rawHref)) return rawHref;

    if (rawHref.startsWith("#")) {
      const fragment = rawHref === "#" ? "" : safeDecode(rawHref.slice(1));
      if (!fragment) return `#page-${currentIndex}`;
      if (fragment.startsWith(`page-${currentIndex}--`)) return `#${fragment}`;
      return `#page-${currentIndex}--${fragment}`;
    }

    if (ASSET_PATTERN.test(rawHref.split("#")[0].split("?")[0])) {
      try {
        const asset = new URL(rawHref, `${SITE_URL.replace(/\/+$/, "")}${baseDir}`);
        return `${stripBase(asset.pathname)}${asset.search}${asset.hash}`;
      } catch {
        return rawHref;
      }
    }

    const hashIndex = rawHref.indexOf("#");
    const rawPath = hashIndex >= 0 ? rawHref.slice(0, hashIndex) : rawHref;
    const fragment = hashIndex >= 0 ? safeDecode(rawHref.slice(hashIndex + 1)) : "";
    if (!rawPath) return fragment ? `#page-${currentIndex}--${fragment}` : `#page-${currentIndex}`;

    const resolved = rawPath.startsWith("/") ? rawPath : joinPath(baseDir, rawPath);
    const pageIndex = pathToIndex.get(toCanonical(resolved));

    if (pageIndex === undefined) return siteHref(toCanonical(resolved), fragment);
    return fragment ? `#page-${pageIndex}--${fragment}` : `#page-${pageIndex}`;
  }

  for (let i = 0; i < articles.length; i++) {
    let content = articles[i].content;
    const canonical = toCanonical(articles[i].path);
    const baseDir = canonical.slice(0, canonical.lastIndexOf("/") + 1);

    // 每篇文章的标题、公式 SVG 和 Mermaid SVG 都可能出现同名 id；
    // 先统一加页码前缀，避免合并后互相覆盖。
    content = content.replace(/\sid="([^"]*)"/g, (_match, id: string) => ` id="page-${i}--${id}"`);

    content = content.replace(
      /url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g,
      (_match, quote: string, id: string) => `url(${quote}#page-${i}--${id}${quote})`,
    );

    content = content.replace(
      /\s(aria-(?:labelledby|describedby|controls|owns|flowto))="([^"]*)"/g,
      (_match, attribute: string, value: string) =>
        ` ${attribute}="${value
          .split(/\s+/)
          .filter(Boolean)
          .map((id) => `page-${i}--${id}`)
          .join(" ")}"`,
    );

    content = content.replace(
      /\s(headers|for)="([^"]*)"/g,
      (_match, attribute: string, value: string) =>
        ` ${attribute}="${value
          .split(/\s+/)
          .filter(Boolean)
          .map((id) => `page-${i}--${id}`)
          .join(" ")}"`,
    );

    content = content.replace(
      /\s(?:xlink:)?href="([^"]*)"/gi,
      (_match, rawHref: string) => ` href="${resolveHref(rawHref, baseDir, i)}"`,
    );

    articles[i].content = content;
  }

  return articles;
}
