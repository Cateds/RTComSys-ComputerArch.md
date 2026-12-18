import type { Html, Root } from "mdast";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkGithubBlockquoteAlert from "remark-github-blockquote-alert";
import remarkMath from "remark-math-v6";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified, type Plugin } from "unified";
import { visit } from "unist-util-visit";
import { remarkExplicitHeadingIds } from "../markdown/directives.ts";
import { rewriteBodyLinks, type ImageMap } from "./llms";
import { mathImageSrc } from "./math-images";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

type MathNode = { type: "math" | "inlineMath"; value: string; data?: unknown };

const remarkFeedMath: Plugin<[string], Root> = (origin) => (tree) => {
  const targets: MathNode[] = [];
  visit(tree, (node) => {
    const math = node as unknown as MathNode;
    if (math.type === "math" || math.type === "inlineMath") targets.push(math);
  });
  for (const math of targets) {
    const display = math.type === "math";
    const src = mathImageSrc(origin, math.value, display);
    const alt = `TeX: ${math.value}`;
    const img = `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" />`;
    // remark-math attaches `data.hName = "code"`; drop it so remark-rehype
    // passes our raw <img> through instead of turning it back into <code>.
    delete math.data;
    Object.assign(math, {
      type: "html",
      value: display ? `<figure class="math-display">${img}</figure>` : img,
    } satisfies Html);
  }
};

/**
 * Render one article body for `content:encoded`.
 *
 * Feed readers usually strip `<math>`, MathJax `<mjx-container>` and inline
 * `<svg>`, so formulas are emitted as hosted `<img>` files instead. Links and
 * pictures are rewritten to absolute production URLs by `rewriteBodyLinks`.
 */
export async function renderFeedHtml(
  body: string,
  { source, origin, images }: { source: string; origin: string; images: ImageMap },
) {
  const markdown = rewriteBodyLinks(body, { source, origin, images });
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkGithubBlockquoteAlert)
    .use(remarkExplicitHeadingIds)
    .use(remarkFeedMath, origin)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeSlug)
    .use(rehypeStringify, { allowDangerousHtml: true });
  return String(await processor.process(markdown));
}
