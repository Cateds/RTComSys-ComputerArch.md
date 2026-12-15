import { mdsvex } from "mdsvex";
import { describe, expect, it } from "vitest";
import { markdownPlugins } from "./config";

/**
 * mdsvex bundles a legacy `remark-parse`: parse-level extensions that only
 * register micromark extensions (`remark-gfm@4`, `remark-math@6`) silently do
 * nothing there. It ships GFM (tables, strikethrough, task lists) itself, and
 * math relies on `remark-math@3`, so these checks guard both assumptions.
 *
 * Pinned down by hand: with `remark-math@3` the MathJax transform sees the
 * `math` / `inlineMath` nodes below, with 4/5/6 it never does — swapping the
 * plugin version therefore has to go together with replacing mdsvex.
 */
const processor = mdsvex({ extensions: [".md"], ...markdownPlugins } as never) as unknown as {
  markup: (input: { content: string; filename: string }) => Promise<{ code: string } | undefined>;
};

async function render(markdown: string) {
  const result = await processor.markup({ content: markdown, filename: "test.md" });
  return result?.code ?? "";
}

describe("markdown pipeline", () => {
  it("renders GFM tables", async () => {
    const code = await render("| 项目 | 说明 |\n| --- | --- |\n| 周期 | 100ms |\n");
    expect(code).toContain("<table>");
    expect(code).toContain("100ms");
  });

  it("renders GFM task lists", async () => {
    const code = await render("- [x] 已完成\n- [ ] 待办\n");
    expect(code).toContain('type="checkbox"');
  });

  it("renders inline and display math through MathJax", { timeout: 30_000 }, async () => {
    const code = await render("行内 $x^2$ 结束。\n\n$$\nE = mc^2\n$$\n");
    expect(code).toContain("math-inline");
    expect(code).toContain("math-display");
    expect(code).toContain("mjx-container");
    expect(code).not.toContain("$x^2$");
  });

  it("keeps MathJax ids stable across compiles", { timeout: 30_000 }, async () => {
    const markdown = "行内 $x^2$ 结束。\n\n$$\nE = mc^2\n$$\n";
    expect(await render(markdown)).toBe(await render(markdown));
  });

  it("hands file links to the browser instead of the client router", async () => {
    const code = await render("[llms.txt](./llms.txt)\n\n[llms-full](./llms-full.txt)\n");
    expect(code.match(/data-sveltekit-reload/g)).toHaveLength(2);
  });
});
