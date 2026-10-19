import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { codeToHtml } from "shiki";
import { remarkAlerts, remarkExplicitHeadingIds } from "./directives";
import { remarkMathJax } from "./mathjax";
import { remarkMermaid } from "./mermaid";
import { remarkRewriteLinks } from "./links";

export const markdownPlugins = {
  remarkPlugins: [
    remarkGfm,
    remarkAlerts,
    remarkMath,
    remarkMathJax,
    remarkMermaid,
    remarkExplicitHeadingIds,
    remarkRewriteLinks,
  ],
  rehypePlugins: [rehypeSlug],
  highlight: {
    highlighter: async (code: string, lang = "text") =>
      codeToHtml(code, {
        lang: lang || "text",
        themes: {
          light: "github-light",
          dark: "github-dark",
        },
        defaultColor: false,
      }),
  },
  smartypants: false,
};
