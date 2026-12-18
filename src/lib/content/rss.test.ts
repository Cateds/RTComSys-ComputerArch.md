import { describe, expect, it } from "vitest";
import { mathImageId } from "./math-images";
import { renderFeedHtml } from "./rss";

const origin = "https://example.com/base";
const images = {
  "/lectures/lec1.assets/image.png": { src: "/lectures/lec1.assets/image.webp" },
};

function render(body: string) {
  return renderFeedHtml(body, { source: "lectures/lec1.md", origin, images });
}

describe("RSS content rendering", () => {
  it("turns inline and display math into hosted SVG images", async () => {
    const html = await render("行内 $x^2$ 结束。\n\n$$\nE = mc^2\n$$\n");
    expect(html).toContain(
      `<img src="${origin}/math/${mathImageId("x^2", false)}.svg" alt="TeX: x^2" />`,
    );
    expect(html).toContain(
      `<figure class="math-display"><img src="${origin}/math/${mathImageId("E = mc^2", true)}.svg"`,
    );
    expect(html).not.toContain("$x^2$");
    expect(html).not.toContain("language-math");
  });

  it("rewrites links and images to absolute production URLs", async () => {
    const html = await render("[Lec.2](./lec2.md#数制)\n\n![system](lec1.assets/image.png)\n");
    expect(html).toContain(`href="${origin}/lectures/lec2/#%E6%95%B0%E5%88%B6"`);
    expect(html).toContain(`src="${origin}/lectures/lec1.assets/image.webp"`);
  });

  it("renders GFM tables and GitHub alerts", async () => {
    const html = await render("| a | b |\n| - | - |\n| 1 | 2 |\n\n> [!TIP]\n> 提示内容\n");
    expect(html).toContain("<table>");
    expect(html).toContain("markdown-alert-tip");
  });

  it("keeps details blocks for readers that support them", async () => {
    const html = await render("<details>\n<summary>展示参考答案</summary>\n\n**解答**\n\n</details>\n");
    expect(html).toContain("<details>");
    expect(html).toContain("<summary>展示参考答案</summary>");
    expect(html).toContain("<strong>解答</strong>");
  });
});
