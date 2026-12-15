import path from "node:path";
import type { Root } from "mdast";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { sourceToRoute } from "./core";

/** The shape `scripts/optimize-images.ts` writes into `.temp/images.json`. */
export type ImageMap = Record<string, { src: string }>;

const external = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

function splitSuffix(url: string) {
  const index = url.search(/[?#]/);
  return index < 0
    ? { pathname: url, suffix: "" }
    : { pathname: url.slice(0, index), suffix: url.slice(index) };
}

/**
 * The span of the destination inside a single `[text](destination)` node. The
 * offsets let the caller rewrite only the URL and keep every other byte of the
 * Markdown (link text, titles, escaping) exactly as it was.
 */
function destinationRange(text: string) {
  const open = text.lastIndexOf("](");
  if (open < 0) return undefined;
  let start = open + 2;
  while (start < text.length && /\s/.test(text[start])) start += 1;
  if (text[start] === "<") {
    const end = text.indexOf(">", start + 1);
    return end < 0 ? undefined : { start: start + 1, end };
  }
  let depth = 0;
  for (let index = start; index < text.length; index += 1) {
    const character = text[index];
    if (character === "\\") {
      index += 1;
    } else if (/\s/.test(character) && depth === 0) {
      return { start, end: index };
    } else if (character === "(") {
      depth += 1;
    } else if (character === ")") {
      if (depth === 0) return { start, end: index };
      depth -= 1;
    }
  }
  return undefined;
}

/** Resolve a content-relative URL to the path it has on the served site. */
function sitePath(pathname: string, source: string) {
  if (pathname.startsWith("/")) return pathname;
  return `/${path.posix.normalize(path.posix.join(path.posix.dirname(source), pathname))}`;
}

/**
 * `llms-full.txt` concatenates every page body into one file at the site root,
 * so the content-relative links and pictures each page was written with no
 * longer point anywhere. Rewrite them to absolute production URLs (and the
 * served webp copy of every picture) before joining the bodies.
 */
export function rewriteBodyLinks(
  body: string,
  { source, origin, images }: { source: string; origin: string; images: ImageMap },
) {
  const tree = unified().use(remarkParse).parse(body) as Root;
  const edits: { start: number; end: number; url: string }[] = [];

  const rewrite = (node: {
    url: string;
    position?: { start: { offset?: number }; end: { offset?: number } };
  }) => {
    if (external.test(node.url)) return;
    const { pathname, suffix } = splitSuffix(node.url);
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;
    const range = destinationRange(body.slice(start, end));
    if (!range) return;

    // A bare `#anchor` has no page of its own once the bodies are joined, so
    // point it at the page that owned it.
    const target = pathname ? sitePath(pathname, source) : sourceToRoute(source);
    const url =
      !pathname || /\.(?:md|svx)$/.test(target)
        ? `${origin}${pathname ? sourceToRoute(target.slice(1)) : target}${suffix}`
        : `${origin}${images[target]?.src ?? target}${suffix}`;
    edits.push({ start: start + range.start, end: start + range.end, url });
  };

  visit(tree, "link", rewrite);
  visit(tree, "image", rewrite);

  // Later edits must not shift the offsets of earlier ones.
  let output = body;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    output = output.slice(0, edit.start) + edit.url + output.slice(edit.end);
  }
  return output;
}
