import { describe, expect, it } from "vitest";
import { moduleScriptPreprocess } from "./module-script";

describe("mdsvex module scripts", () => {
  it("rewrites the deprecated context attribute for Svelte 5", () => {
    const result = moduleScriptPreprocess.markup({
      filename: "note.md",
      content: '<script context="module">\nexport const metadata = {};\n</script>',
    });
    expect(result?.code).toBe('<script module>\nexport const metadata = {};\n</script>');
  });

  it("leaves documents without a module script untouched", () => {
    const result = moduleScriptPreprocess.markup({
      filename: "note.md",
      content: "<h1>Hello</h1>",
    });
    expect(result).toBeUndefined();
  });

  it("does not rewrite Svelte components", () => {
    const result = moduleScriptPreprocess.markup({
      filename: "Component.svelte",
      content: '<script context="module">export const value = 1;</script>',
    });
    expect(result).toBeUndefined();
  });
});
