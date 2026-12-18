import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { Root } from "mdast";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";

type OptimizedImage = { src: string; width: number; height: number };

const manifestFile = ".temp/images.json";
let cachedImages: { modified: number; images: Record<string, OptimizedImage> } | undefined;

/**
 * The webp map written by `syncAssets()` (see `scripts/optimize-images.ts`).
 * A missing manifest just means "keep the original files", so a reader that
 * starts before the first conversion still renders.
 */
function optimizedImages() {
  try {
    const { mtimeMs } = statSync(manifestFile);
    if (cachedImages?.modified === mtimeMs) return cachedImages.images;
    const images = JSON.parse(readFileSync(manifestFile, "utf8")) as Record<string, OptimizedImage>;
    cachedImages = { modified: mtimeMs, images };
    return images;
  } catch {
    return {};
  }
}

function routeFromSource(source: string) {
  const withoutExtension = source.replace(/\.(?:md|svx)$/, "");
  if (withoutExtension === "index") return "/";
  if (withoutExtension.endsWith("/index")) return `/${withoutExtension.slice(0, -6)}/`;
  return `/${withoutExtension}/`;
}

function splitSuffix(url: string) {
  const index = url.search(/[?#]/);
  return index < 0
    ? { pathname: url, suffix: "" }
    : {
        pathname: url.slice(0, index),
        suffix: url.slice(index),
      };
}

function isExternal(url: string) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url);
}

export const remarkRewriteLinks: Plugin<[], Root> = () => (tree, file) => {
  const legacyFilename = (file as typeof file & { filename?: string }).filename;
  const filename = (file.path ?? legacyFilename)?.replaceAll(path.sep, "/");
  const marker = "/content/";
  const source = filename?.includes(marker)
    ? filename.slice(filename.indexOf(marker) + marker.length)
    : undefined;
  const base = process.env.DEPLOY_TARGET === "github-pages" ? "/RTComSys-ComputerArch.md" : "";

  /** Resolve a content-relative URL to the path it has on the served site. */
  function contentPath(url: string) {
    const { pathname, suffix } = splitSuffix(url);
    if (!pathname) return undefined;
    if (pathname.startsWith("/")) return { target: pathname, suffix };
    if (!source) return undefined;
    return {
      target: `/${path.posix.normalize(path.posix.join(path.posix.dirname(source), pathname))}`,
      suffix,
    };
  }

  /**
   * Files such as `llms.txt` are served as-is, not rendered as a page.
   * SvelteKit's client router still takes over same-origin links and applies
   * the `trailingSlash` policy, so `./llms.txt` navigates to `/llms.txt/` and
   * lands on the 404 page. `data-sveltekit-reload` hands these links back to
   * the browser, which keeps the URL the author wrote.
   */
  const fileExtension =
    /\.(?:txt|xml|pdf|zip|csv|json|webp|avif|png|jpe?g|gif|svg|mp4|webm|wasm|ics)$/i;

  function markFileLink(node: { url: string; data?: unknown }) {
    const { pathname } = splitSuffix(node.url);
    if (!pathname || !fileExtension.test(pathname)) return;
    const data = (node.data ?? {}) as { hProperties?: Record<string, unknown> };
    node.data = { ...data, hProperties: { ...data.hProperties, "data-sveltekit-reload": "" } };
  }

  visit(tree, "link", (node) => {
    if (/^(?:[a-z]+:|\/\/|mailto:|tel:)/i.test(node.url)) return;
    const { pathname, suffix } = splitSuffix(node.url);
    if (!pathname) return;

    if (pathname.startsWith("/")) {
      node.url = `${base}${pathname}${pathname.endsWith("/") || path.posix.extname(pathname) ? "" : "/"}${suffix}`;
    } else if (source && /\.(?:md|svx)$/.test(pathname)) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(source), pathname));
      node.url = `${base}${routeFromSource(target)}${suffix}`;
    }

    markFileLink(node);
  });

  visit(tree, "image", (node) => {
    // Only converted pictures carry dimensions; for everything else the browser
    // sizes the image itself, which beats a guessed aspect ratio.
    const properties: Record<string, unknown> = { loading: "lazy", decoding: "async" };
    if (source && !isExternal(node.url)) {
      const resolved = contentPath(node.url);
      const optimized = resolved && optimizedImages()[resolved.target];
      if (resolved && optimized) {
        node.url = `${base}${optimized.src}${resolved.suffix}`;
        properties.width = optimized.width;
        properties.height = optimized.height;
      } else if (resolved) {
        node.url = `${base}${resolved.target}${resolved.suffix}`;
      }
    }
    const target: { data?: unknown } = node;
    const data = (target.data ?? {}) as { hProperties?: Record<string, unknown> };
    target.data = { ...data, hProperties: { ...data.hProperties, ...properties } };
  });

  // Raw `<img>` tags (the Obsidian/EP export style) point at the same files.
  visit(tree, "html", (node) => {
    if (!source || !node.value.includes("<img")) return;
    node.value = node.value.replace(/<img\b[^>]*>/gi, (tag) => {
      const attribute = tag.match(/\bsrc\s*=\s*(["'])(.*?)\1/i);
      if (!attribute || isExternal(attribute[2])) return tag;
      const resolved = contentPath(attribute[2]);
      const optimized = resolved && optimizedImages()[resolved.target];
      if (!resolved || !optimized) return tag;
      let rewritten = tag.replace(
        attribute[0],
        `src=${attribute[1]}${base}${optimized.src}${resolved.suffix}${attribute[1]}`,
      );
      // Insert before the closing bracket: `/>` keeps a stray slash otherwise.
      const additions = [
        /\bloading\s*=/i.test(rewritten) ? "" : ' loading="lazy"',
        /\bdecoding\s*=/i.test(rewritten) ? "" : ' decoding="async"',
      ].join("");
      if (additions) rewritten = rewritten.replace(/\s*\/?>$/, `${additions}>`);
      return rewritten;
    });
  });
};
