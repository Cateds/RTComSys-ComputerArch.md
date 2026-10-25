import path from "node:path";
import GithubSlugger from "github-slugger";
import matter from "gray-matter";
import { toString } from "mdast-util-to-string";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import type { Heading } from "./types";

export function sourceToRoute(source: string) {
  const normalized = source.replaceAll(path.sep, "/").replace(/\.(?:md|svx)$/, "");
  if (normalized === "index") return "/";
  if (normalized.endsWith("/index")) return `/${normalized.slice(0, -"/index".length)}/`;
  return `/${normalized}/`;
}

export function normalizeRoute(route: string) {
  if (route === "/") return route;
  return `/${route.replace(/^\/+|\/+$/g, "")}/`;
}

export function parseDocument(source: string) {
  const parsed = matter(source);
  const tree = unified().use(remarkParse).parse(parsed.content);
  const slugger = new GithubSlugger();
  const headings: Heading[] = [];

  visit(tree, "heading", (node) => {
    const rawText = toString(node);
    const explicit = rawText.match(/\s*\{#([A-Za-z][\w:.-]*)\}\s*$/);
    const text = explicit ? rawText.slice(0, explicit.index).trimEnd() : rawText;
    headings.push({
      depth: node.depth,
      text,
      id: explicit?.[1] ?? slugger.slug(text),
    });
  });

  const links: string[] = [];
  const images: string[] = [];
  visit(tree, "link", (node) => links.push(node.url));
  visit(tree, "image", (node) => images.push(node.url));

  // The first normal paragraph is a useful fallback for pages that only carry
  // a title in frontmatter. Blockquotes are skipped so a handout quote or an
  // alert does not become the page description.
  let excerpt: string | undefined;
  visit(tree, "paragraph", (node, _index, parent) => {
    if (excerpt || parent?.type === "blockquote") return;
    const text = toString(node).replace(/\s+/g, " ").trim();
    if (text) excerpt = text;
  });

  return {
    body: parsed.content,
    frontmatter: parsed.data as Record<string, unknown>,
    headings,
    links,
    images,
    excerpt: excerpt ? truncateText(excerpt, 160) : undefined,
  };
}

function truncateText(text: string, max: number) {
  const characters = Array.from(text);
  return characters.length > max ? `${characters.slice(0, max).join("")}…` : text;
}

export function deriveTitle(
  filename: string,
  frontmatter: Record<string, unknown>,
  headings: Heading[],
) {
  const sidebar = frontmatter.sidebar;
  if (sidebar && typeof sidebar === "object" && "title" in sidebar) {
    const title = (sidebar as { title?: unknown }).title;
    if (typeof title === "string" && title.trim()) return title.trim();
  }
  if (typeof frontmatter.title === "string" && frontmatter.title.trim()) {
    return frontmatter.title.trim();
  }
  return headings.find((heading) => heading.depth === 1)?.text ?? path.parse(filename).name;
}

export function countReadingUnits(source: string) {
  const withoutMarkup = source
    .replace(/^---[\s\S]*?---/m, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]\([^)]*\)/g, (match) => match.replace(/\]\([^)]*\)$/, "]"));
  const chinese = withoutMarkup.match(/[\p{Script=Han}]/gu)?.length ?? 0;
  const latin = withoutMarkup.match(/[A-Za-z0-9]+(?:[-_][A-Za-z0-9]+)*/g)?.length ?? 0;
  return chinese + latin;
}

export function naturalCompare(a: string, b: string) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}
