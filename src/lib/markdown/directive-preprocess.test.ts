import { describe, expect, it } from "vitest";
import { directivePreprocess } from "./directive-preprocess";

describe("VitePress-style directives", () => {
  it("normalizes containers to GitHub alert syntax", () => {
    const result = directivePreprocess.markup({
      filename: "note.md",
      content: ":::tip\nKeep the deadline visible.\n:::",
    });
    expect(result?.code).toBe("> [!TIP]\n> Keep the deadline visible.");
  });

  it("ignores ordinary Svelte files", () => {
    expect(
      directivePreprocess.markup({ filename: "Page.svelte", content: ":::tip" }),
    ).toBeUndefined();
  });
});
