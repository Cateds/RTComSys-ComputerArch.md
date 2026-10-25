import { describe, expect, it } from "vitest";
import {
  countReadingUnits,
  deriveTitle,
  naturalCompare,
  normalizeRoute,
  parseDocument,
  sourceToRoute,
} from "./core";

describe("content routes", () => {
  it("maps index and note files to clean routes", () => {
    expect(sourceToRoute("index.md")).toBe("/");
    expect(sourceToRoute("lectures/lec1.md")).toBe("/lectures/lec1/");
    expect(sourceToRoute("appendix/index.svx")).toBe("/appendix/");
  });

  it("normalizes route boundaries", () => {
    expect(normalizeRoute("lectures/lec1")).toBe("/lectures/lec1/");
    expect(normalizeRoute("/")).toBe("/");
  });
});

describe("document metadata", () => {
  it("extracts headings and stable Chinese slugs", () => {
    const parsed = parseDocument("# 课程标题\n\n## 实时系统\n\n### Deadline Analysis");
    expect(parsed.headings).toEqual([
      { depth: 1, text: "课程标题", id: "课程标题" },
      { depth: 2, text: "实时系统", id: "实时系统" },
      { depth: 3, text: "Deadline Analysis", id: "deadline-analysis" },
    ]);
  });

  it("prefers frontmatter titles over the first h1", () => {
    const parsed = parseDocument("# Heading");
    expect(deriveTitle("note.md", { title: "Frontmatter" }, parsed.headings)).toBe("Frontmatter");
    expect(deriveTitle("note.md", {}, parsed.headings)).toBe("Heading");
  });

  it("derives an excerpt from the first normal paragraph", () => {
    const parsed = parseDocument(
      "> a quote\n\n# Heading\n\nFirst **real** paragraph.\n\nSecond paragraph.",
    );
    expect(parsed.excerpt).toBe("First real paragraph.");
  });

  it("truncates long excerpts", () => {
    const parsed = parseDocument("字".repeat(200));
    expect(parsed.excerpt?.endsWith("…")).toBe(true);
    expect(Array.from(parsed.excerpt ?? "")).toHaveLength(161);
  });

  it("counts mixed Chinese and Latin reading units", () => {
    expect(countReadingUnits("实时 system architecture 2026")).toBe(5);
  });
});

describe("natural ordering", () => {
  it("sorts numbered lectures naturally", () => {
    expect(["lec10.md", "lec2.md", "lec1.md"].sort(naturalCompare)).toEqual([
      "lec1.md",
      "lec2.md",
      "lec10.md",
    ]);
  });
});
