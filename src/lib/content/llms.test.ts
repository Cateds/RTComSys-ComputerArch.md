import { describe, expect, it } from "vitest";
import { rewriteBodyLinks } from "./llms";

const origin = "https://example.com/base";
const images = {
  "/lectures/lec1.assets/image.png": { src: "/lectures/lec1.assets/image.webp" },
};

function rewrite(body: string) {
  return rewriteBodyLinks(body, { source: "lectures/lec1.md", origin, images });
}

describe("llms-full body rewriting", () => {
  it("resolves page links to absolute routes", () => {
    expect(rewrite("[Lec.2 计算机数制](./lec2.md#数制)")).toBe(
      `[Lec.2 计算机数制](${origin}/lectures/lec2/#数制)`,
    );
    expect(rewrite("[Lec.1](../tutorials/tutorial1.svx)")).toBe(
      `[Lec.1](${origin}/tutorials/tutorial1/)`,
    );
  });

  it("points pictures at the served webp copy", () => {
    expect(rewrite("![system](lec1.assets/image.png)")).toBe(
      `![system](${origin}/lectures/lec1.assets/image.webp)`,
    );
    expect(rewrite("![other](lec1.assets/missing.png)")).toBe(
      `![other](${origin}/lectures/lec1.assets/missing.png)`,
    );
  });

  it("keeps titles, external links and anchors intact", () => {
    expect(rewrite('[x](./lec2.md "标题")')).toBe(`[x](${origin}/lectures/lec2/ "标题")`);
    expect(rewrite("[x](https://example.org/a.md)")).toBe("[x](https://example.org/a.md)");
    expect(rewrite("[x](#缓存)")).toBe(`[x](${origin}/lectures/lec1/#缓存)`);
  });

  it("leaves code blocks alone", () => {
    const body = "```md\n[not a link](./nope.md)\n```\n";
    expect(rewrite(body)).toBe(body);
  });

  it("rewrites root-relative site paths without doubling the base", () => {
    expect(rewrite("[stats](/papers/stats/)")).toBe(`[stats](${origin}/papers/stats/)`);
  });
});
