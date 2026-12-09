/**
 * mdsvex 0.12 emits frontmatter as a legacy `<script context="module">`, which
 * Svelte 5 reports as deprecated. This preprocessor runs after mdsvex and
 * rewrites that attribute before the Svelte compiler sees the document.
 */
export const moduleScriptPreprocess = {
  name: "course-module-script",
  markup({ content, filename }: { content: string; filename?: string }) {
    if (!filename || !/\.(?:md|svx)$/.test(filename)) return;
    const code = content.replace(/^<script context="module">/gm, "<script module>");
    if (code === content) return;
    return { code };
  },
};
