import rehypeSlug from "rehype-slug";
import remarkMath from "remark-math";
import { codeToHtml } from "shiki";
import { remarkAlerts, remarkExplicitHeadingIds } from "./directives.ts";
import { remarkMathJax } from "./mathjax.ts";
import { remarkMermaid } from "./mermaid.ts";
import { remarkRewriteLinks } from "./links.ts";

const shikiOptions = {
  themes: { light: "github-light", dark: "github-dark" },
  defaultColor: false,
} as const;

/**
 * `{` and `}` in rendered HTML would be parsed as Svelte expressions, and a
 * plain `<` would start a tag — escape text that reaches the compiled template.
 */
function escapeText(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("{", "&#123;")
    .replaceAll("}", "&#125;");
}

/** Shiki already escapes `&`, `<` and `>`; only the Svelte braces are left. */
function escapeBraces(html: string) {
  return html.replaceAll("{", "&#123;").replaceAll("}", "&#125;");
}

type CodeMeta = { title?: string; lineNumbers: boolean };

function parseMeta(meta: string): CodeMeta {
  const title =
    /title=(?:"([^"]*)"|'([^']*)')/.exec(meta)?.[1] ?? /(?:^|\s)title=(\S+)/.exec(meta)?.[1];
  return {
    title: title?.trim() || undefined,
    lineNumbers: /(?:^|\s)showLineNumbers(?:\s|$)/.test(meta),
  };
}

async function highlight(code: string, lang = "text", meta = "") {
  const language = (lang || "text").trim() || "text";
  const source = code.replace(/\n$/, "");
  const { title, lineNumbers } = parseMeta(meta);

  let inner: string;
  try {
    inner = await codeToHtml(source, { lang: language, ...shikiOptions });
  } catch {
    // An unknown fence language should not break the page.
    inner = await codeToHtml(source, { lang: "text", ...shikiOptions });
  }

  const attributes = [
    'class="code-frame"',
    `data-lang="${escapeText(language)}"`,
    title ? `data-title="${escapeText(title)}"` : "",
    lineNumbers ? 'data-line-numbers="true"' : "",
  ]
    .filter(Boolean)
    .join(" ");

  const head = [
    `<span class="code-lang">${escapeText(language)}</span>`,
    title ? `<span class="code-title">${escapeText(title)}</span>` : "",
  ]
    .filter(Boolean)
    .join("");

  return `<div ${attributes}><div class="code-head">${head}</div>${escapeBraces(inner)}</div>`;
}

/**
 * mdsvex bundles a legacy `remark-parse` and brings GFM itself (tables,
 * strikethrough, task lists), so there is no `remark-gfm` in the list — and no
 * way past `remark-math@3` either: newer versions only register micromark
 * extensions, which that parser never reads. `pipeline.test.ts` covers both.
 */
export const markdownPlugins = {
  remarkPlugins: [
    remarkAlerts,
    remarkMath,
    remarkMathJax,
    remarkMermaid,
    remarkExplicitHeadingIds,
    remarkRewriteLinks,
  ],
  rehypePlugins: [rehypeSlug],
  highlight: { highlighter: highlight },
  smartypants: false,
};
