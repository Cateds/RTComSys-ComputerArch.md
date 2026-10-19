import path from "node:path";
import type { Root } from "mdast";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";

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

export const remarkRewriteLinks: Plugin<[], Root> = () => (tree, file) => {
  const legacyFilename = (file as typeof file & { filename?: string }).filename;
  const filename = (file.path ?? legacyFilename)?.replaceAll(path.sep, "/");
  const marker = "/content/";
  const source = filename?.includes(marker)
    ? filename.slice(filename.indexOf(marker) + marker.length)
    : undefined;
  const base = process.env.DEPLOY_TARGET === "github-pages" ? "/RTComSys-ComputerArch.md" : "";

  visit(tree, "link", (node) => {
    if (/^(?:[a-z]+:|\/\/|mailto:|tel:)/i.test(node.url)) return;
    const { pathname, suffix } = splitSuffix(node.url);
    if (!pathname) return;

    if (pathname.startsWith("/")) {
      node.url = `${base}${pathname}${pathname.endsWith("/") || path.posix.extname(pathname) ? "" : "/"}${suffix}`;
      return;
    }

    if (source && /\.(?:md|svx)$/.test(pathname)) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(source), pathname));
      node.url = `${base}${routeFromSource(target)}${suffix}`;
    }
  });

  visit(tree, "image", (node) => {
    if (!source || /^(?:[a-z]+:|\/\/|data:)/i.test(node.url)) return;
    const { pathname, suffix } = splitSuffix(node.url);
    const target = pathname.startsWith("/")
      ? pathname
      : `/${path.posix.normalize(path.posix.join(path.posix.dirname(source), pathname))}`;
    node.url = `${base}${target}${suffix}`;
  });
};
