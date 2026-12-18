import { createHash } from "node:crypto";
import { existsSync, globSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import MathJax from "mathjax";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math-v6";
import remarkParse from "remark-parse";
import { unified } from "unified";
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

/** Stable content hash so a formula keeps the same URL across builds. */
export function mathImageId(tex: string, display: boolean) {
  return createHash("sha1").update(display ? `d:${tex}` : `i:${tex}`).digest("hex").slice(0, 16);
}

export function mathImageSrc(base: string, tex: string, display: boolean) {
  return `${base.replace(/\/+$/, "")}/math/${mathImageId(tex, display)}.svg`;
}

/** Formulas have to stay legible on both light and dark feed readers. */
const COLOR_STYLE =
  "<style>svg{color:#6b7280}@media(prefers-color-scheme:dark){svg{color:#d1d5db}}</style>";
const BASE_FONT_PX = 18;

/**
 * Turn MathJax's `<mjx-container><svg>` output into a standalone SVG file.
 * MathJax measures with `ex` relative to its container stylesheet, which feed
 * readers never load, so bake the viewBox to real pixels and add a neutral
 * color that follows the reader's color scheme.
 */
function prepareSvg(xml: string) {
  const start = xml.indexOf("<svg");
  const end = xml.lastIndexOf("</svg>");
  if (start < 0 || end < 0) throw new Error("MathJax returned no SVG");
  let svg = xml.slice(start, end + "</svg>".length);

  const viewBox = /viewBox="([^"]+)"/.exec(svg)?.[1];
  if (viewBox) {
    const [, , width, height] = viewBox.trim().split(/\s+/).map(Number);
    if (Number.isFinite(width) && Number.isFinite(height)) {
      const px = (value: number) => `${Math.round((value / 1000) * BASE_FONT_PX * 100) / 100}`;
      svg = svg
        .replace(/\swidth="[^"]*"/, ` width="${px(width)}"`)
        .replace(/\sheight="[^"]*"/, ` height="${px(height)}"`);
    }
  }

  // MathJax puts a `vertical-align` inline style on the svg; harmless on its
  // own, but feed readers strip inline styles anyway.
  svg = svg.replace(/\sstyle="[^"]*"/, "");
  return svg.replace(/(<svg\b[^>]*>)/, `$1${COLOR_STYLE}`);
}

async function renderMathSvg(tex: string, display: boolean) {
  const mathJax = await getMathJax();
  const node = await mathJax.tex2svgPromise(tex, { display });
  return prepareSvg(mathJax.startup.adaptor.serializeXML(node));
}

function extractMath(markdown: string) {
  const tree = unified().use(remarkParse).use(remarkGfm).use(remarkMath).parse(markdown);
  const formulas: { tex: string; display: boolean }[] = [];
  visit(tree, (node) => {
    const math = node as unknown as MathNode;
    if (math.type !== "math" && math.type !== "inlineMath") return;
    formulas.push({ tex: math.value, display: math.type === "math" });
  });
  return formulas;
}

function collectFormulas(contentDir: string) {
  const seen = new Map<string, { tex: string; display: boolean }>();
  for (const file of globSync("**/*.{md,svx}", { cwd: contentDir }).sort()) {
    const raw = readFileSync(path.join(contentDir, file), "utf8");
    for (const formula of extractMath(matter(raw).content)) {
      seen.set(mathImageId(formula.tex, formula.display), formula);
    }
  }
  return seen;
}

/**
 * Render every formula in `content/` to `static/math/<hash>.svg` so the RSS
 * feed can embed math as ordinary `<img>` tags (feed readers strip MathML and
 * MathJax SVG containers). Existing files are reused; stale ones are removed.
 */
export async function syncMathImages(
  contentDir = path.join(process.cwd(), "content"),
  outDir = path.join(process.cwd(), "static", "math"),
) {
  mkdirSync(outDir, { recursive: true });
  const formulas = collectFormulas(contentDir);
  for (const [id, formula] of formulas) {
    const target = path.join(outDir, `${id}.svg`);
    if (existsSync(target)) continue;
    writeFileSync(target, await renderMathSvg(formula.tex, formula.display), "utf8");
  }
  const keep = new Set([...formulas.keys()].map((id) => `${id}.svg`));
  for (const name of readdirSync(outDir)) {
    if (!keep.has(name)) unlinkSync(path.join(outDir, name));
  }
  return formulas.size;
}
