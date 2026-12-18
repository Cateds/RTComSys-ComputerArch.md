import { execFileSync } from "node:child_process";
import { existsSync, globSync, readFileSync } from "node:fs";
import path from "node:path";
import siteConfig, { type SidebarItem } from "../../../site.config";
import {
  countReadingUnits,
  deriveTitle,
  naturalCompare,
  normalizeRoute,
  parseDocument,
  sourceToRoute,
} from "./core";
import type { DocumentMeta, PageNavigation, ResolvedSidebarItem } from "./types";

const root = process.cwd();
const contentRoot = path.join(root, "content");

type InternalDocument = DocumentMeta & {
  body: string;
  links: string[];
  images: string[];
};

function getLastUpdated(source: string) {
  try {
    return (
      execFileSync("git", ["log", "-1", "--format=%cI", "--", path.join("content", source)], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim() || undefined
    );
  } catch {
    return undefined;
  }
}

function buildDocuments() {
  const files = globSync("**/*.{md,svx}", { cwd: contentRoot }).sort(naturalCompare);
  const documents = files.map<InternalDocument>((source) => {
    const raw = readFileSync(path.join(contentRoot, source), "utf8");
    const parsed = parseDocument(raw);
    const wordCount = countReadingUnits(parsed.body);
    return {
      source: source.replaceAll(path.sep, "/"),
      route: sourceToRoute(source),
      title: deriveTitle(source, parsed.frontmatter, parsed.headings),
      description:
        typeof parsed.frontmatter.description === "string" && parsed.frontmatter.description.trim()
          ? parsed.frontmatter.description.trim()
          : parsed.excerpt,
      headings: parsed.headings,
      wordCount,
      readTime: Math.max(1, Math.ceil(wordCount / 275)),
      lastUpdated: getLastUpdated(source),
      frontmatter: parsed.frontmatter,
      body: parsed.body,
      links: parsed.links,
      images: parsed.images,
    };
  });

  const routes = new Map<string, InternalDocument>();
  for (const document of documents) {
    if (routes.has(document.route)) throw new Error(`Duplicate content route: ${document.route}`);
    routes.set(document.route, document);
  }

  validateReferences(documents, routes);
  return { documents, routes };
}

function stripTarget(target: string) {
  const hash = target.indexOf("#");
  const query = target.indexOf("?");
  const end = Math.min(hash < 0 ? target.length : hash, query < 0 ? target.length : query);
  return target.slice(0, end);
}

function splitTarget(target: string) {
  const hash = target.indexOf("#");
  return {
    path: stripTarget(target),
    fragment: hash >= 0 ? decodeURIComponent(target.slice(hash + 1)) : undefined,
  };
}

function resolveDocumentTarget(document: InternalDocument, target: string) {
  const parsed = splitTarget(target);
  if (!parsed.path) return { route: document.route, fragment: parsed.fragment };
  if (parsed.path.startsWith("/")) {
    return { route: normalizeRoute(parsed.path), fragment: parsed.fragment };
  }

  const relative = path.posix.normalize(
    path.posix.join(path.posix.dirname(document.source), parsed.path),
  );
  const withoutExtension = relative.replace(/\.(?:md|svx)$/, "");
  return { route: sourceToRoute(withoutExtension), fragment: parsed.fragment };
}

function validateReferences(documents: InternalDocument[], routes: Map<string, InternalDocument>) {
  const errors: string[] = [];
  const generatedFiles = new Set(["llms.txt", "llms-full.txt"]);
  // Routes served outside the content manifest but still valid link targets.
  const nonContentRoutes = new Set(["/rss/", "/rss.xml"]);
  for (const document of documents) {
    for (const target of document.images) {
      if (/^(?:[a-z]+:|\/\/|data:)/i.test(target)) continue;
      const imagePath = target.startsWith("/")
        ? path.join(contentRoot, target)
        : path.resolve(contentRoot, path.posix.dirname(document.source), stripTarget(target));
      if (!existsSync(imagePath)) errors.push(`${document.source}: missing image ${target}`);
    }

    for (const target of document.links) {
      if (/^(?:[a-z]+:|\/\/|mailto:|tel:)/i.test(target)) continue;
      const targetPath = stripTarget(target);
      if (generatedFiles.has(targetPath.replace(/^\.\//, ""))) continue;
      if (nonContentRoutes.has(targetPath)) continue;
      const resolved = resolveDocumentTarget(document, target);
      const destination = routes.get(resolved.route);
      if (!destination) {
        errors.push(`${document.source}: missing document ${target} (${resolved.route})`);
        continue;
      }
      if (
        resolved.fragment &&
        !destination.headings.some((heading) => heading.id === resolved.fragment)
      ) {
        errors.push(`${document.source}: missing heading ${target}`);
      }
    }
  }

  if (errors.length) throw new Error(`Content validation failed:\n${errors.join("\n")}`);
}

const manifest = buildDocuments();

function documentForRoute(route: string) {
  return manifest.routes.get(normalizeRoute(route));
}

function resolveSidebar(items: SidebarItem[]): ResolvedSidebarItem[] {
  return items.flatMap<ResolvedSidebarItem>((item) => {
    if (typeof item === "string") {
      const document = documentForRoute(item);
      if (!document) throw new Error(`Sidebar references missing route: ${item}`);
      return [{ text: document.title, link: document.route }];
    }

    const explicit = item.items ? resolveSidebar(item.items) : [];
    const generated = item.autogenerate
      ? manifest.documents
          .filter(
            (document) => path.posix.dirname(document.source) === item.autogenerate?.directory,
          )
          .filter((document) => {
            const sidebar = document.frontmatter.sidebar;
            return !(
              sidebar &&
              typeof sidebar === "object" &&
              "hidden" in sidebar &&
              sidebar.hidden
            );
          })
          .sort((a, b) => {
            const aSidebar = a.frontmatter.sidebar as { order?: number } | undefined;
            const bSidebar = b.frontmatter.sidebar as { order?: number } | undefined;
            return (
              (aSidebar?.order ?? Number.MAX_SAFE_INTEGER) -
                (bSidebar?.order ?? Number.MAX_SAFE_INTEGER) || naturalCompare(a.source, b.source)
            );
          })
          .map((document) => ({ text: document.title, link: document.route }))
      : [];

    if (item.link) {
      const document = documentForRoute(item.link);
      if (!document) throw new Error(`Sidebar references missing route: ${item.link}`);
    }

    return [
      {
        text: item.text,
        link: item.link ? normalizeRoute(item.link) : undefined,
        collapsed: item.collapsed,
        items: [...explicit, ...generated],
      },
    ];
  });
}

export const sidebar = resolveSidebar(siteConfig.sidebar);

function flattenSidebar(items: ResolvedSidebarItem[]): InternalDocument[] {
  const result: InternalDocument[] = [];
  for (const item of items) {
    if (item.link) {
      const document = documentForRoute(item.link);
      if (document) result.push(document);
    }
    if (item.items) result.push(...flattenSidebar(item.items));
  }
  return result;
}

export const readingOrder = flattenSidebar(sidebar);

export function getDocument(route: string): DocumentMeta | undefined {
  const document = documentForRoute(route);
  if (!document) return undefined;
  const { body: _body, links: _links, images: _images, ...metadata } = document;
  return metadata;
}

export function getDocumentSource(route: string) {
  return documentForRoute(route)?.source;
}

export function getNavigation(route: string): PageNavigation {
  const index = readingOrder.findIndex((document) => document.route === normalizeRoute(route));
  if (index < 0) return {};
  const select = (document?: InternalDocument) =>
    document ? { route: document.route, title: document.title } : undefined;
  return {
    previous: select(readingOrder[index - 1]),
    next: select(readingOrder[index + 1]),
  };
}

export function getPrerenderEntries() {
  return manifest.documents
    .filter((document) => document.route !== "/")
    .map((document) => ({ slug: document.route.slice(1, -1) }));
}

export function getLlmDocuments() {
  return readingOrder.map((document) => ({
    route: document.route,
    source: document.source,
    title: document.title,
    description: document.description,
    body: document.body,
  }));
}

/** Feed entries follow the sidebar order and omit the home page. */
export function getFeedDocuments() {
  return readingOrder
    .filter((document) => document.route !== "/")
    .map(({ route, title, description, lastUpdated, source, body }) => ({
      route,
      title,
      description,
      lastUpdated,
      source,
      body,
    }));
}
