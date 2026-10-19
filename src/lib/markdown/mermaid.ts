import type { Html, Root } from "mdast";
import type { Plugin } from "unified";
import { visit } from "unist-util-visit";

let queue = Promise.resolve();
const configuredBrowser = process.env.MERMAID_BROWSER_PATH;
if (!configuredBrowser) process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";

const renderer = import("mermaid-isomorphic").then(({ createMermaidRenderer }) =>
  createMermaidRenderer(
    configuredBrowser ? { launchOptions: { executablePath: configuredBrowser } } : {},
  ),
);

async function renderMermaid(source: string) {
  let output = "";
  const task = queue.then(async () => {
    const render = await renderer;
    const [result] = await render([source], {
      mermaidConfig: {
        startOnLoad: false,
        securityLevel: "strict",
        htmlLabels: false,
        theme: "base",
        themeVariables: {
          background: "transparent",
          fontFamily: "Inter, sans-serif",
          primaryColor: "#edf3f0",
          primaryTextColor: "#1f302b",
          primaryBorderColor: "#527b6d",
          lineColor: "#527066",
          secondaryColor: "#f7faf8",
          tertiaryColor: "#dce8e3",
          clusterBkg: "#f7faf8",
          clusterBorder: "#91aaa1",
          edgeLabelBackground: "#f7faf8",
          textColor: "#1f302b",
        },
        flowchart: { curve: "basis", htmlLabels: false },
      },
    });

    if (!result) throw new Error("Mermaid returned no render result.");
    if (result.status === "rejected") throw result.reason;
    output = result.value.svg;
  });

  queue = task.catch(() => undefined);
  await task;
  return output;
}

export const remarkMermaid: Plugin<[], Root> = () => async (tree, file) => {
  const jobs: Promise<void>[] = [];

  visit(tree, "code", (node) => {
    if (node.lang?.toLowerCase() !== "mermaid") return;
    jobs.push(
      renderMermaid(node.value)
        .then((svg) => {
          Object.assign(node, {
            type: "html",
            value: `{@html ${JSON.stringify(`<figure class="mermaid-diagram" data-pagefind-ignore>${svg}</figure>`)}}`,
          } satisfies Html);
        })
        .catch((error: unknown) => {
          file.fail(
            `Mermaid could not render this diagram: ${error instanceof Error ? error.message : String(error)}`,
            node,
          );
        }),
    );
  });

  await Promise.all(jobs);
};
