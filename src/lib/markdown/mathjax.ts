import MathJax from "mathjax";
import type { Code, Html, InlineCode, Root } from "mdast";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";

type MathJaxInstance = Awaited<ReturnType<typeof MathJax.init>>;
type MathNode = { type: "math" | "inlineMath"; value: string };

let instance: Promise<MathJaxInstance> | undefined;

function getMathJax() {
  return (instance ??= MathJax.init({
    loader: { load: ["input/tex", "output/svg"] },
    output: {
      displayOverflow: "overflow",
      linebreaks: { inline: false },
    },
    tex: {
      macros: {
        degree: "{^\\circ}",
      },
    },
    svg: { fontCache: "local" },
  }));
}

async function render(value: string, display: boolean) {
  const mathJax = await getMathJax();
  const node = await mathJax.tex2svgPromise(value, { display });
  return mathJax.startup.adaptor.serializeXML(node);
}

function escapeAttribute(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("{", "&#123;")
    .replaceAll("}", "&#125;");
}

export const remarkMathJax: Plugin<[], Root> = () => async (tree, file) => {
  const jobs: Promise<void>[] = [];

  visit(tree, (node) => {
    const mathNode = node as unknown as MathNode;
    if (mathNode.type !== "math" && mathNode.type !== "inlineMath") return;
    const display = mathNode.type === "math";

    jobs.push(
      render(mathNode.value, display)
        .then((svg) => {
          const tag = display ? "div" : "span";
          const markup = `<${tag} class="math math-${display ? "display" : "inline"}" role="math" aria-label="TeX: ${escapeAttribute(mathNode.value)}">${svg.replace("<mjx-container ", '<mjx-container aria-hidden="true" ')}</${tag}>`;
          Object.assign(node, {
            type: "html",
            value: `{@html ${JSON.stringify(markup)}}`,
          } satisfies Html);
        })
        .catch((error: unknown) => {
          const message = `MathJax could not render ${display ? "display" : "inline"} math: ${error instanceof Error ? error.message : String(error)}`;
          file.fail(message, node);
          Object.assign(
            node,
            display
              ? ({ type: "code", lang: "math-error", value: mathNode.value } satisfies Code)
              : ({ type: "inlineCode", value: mathNode.value } satisfies InlineCode),
          );
        }),
    );
  });

  await Promise.all(jobs);
};
