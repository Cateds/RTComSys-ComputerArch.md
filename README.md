# RTComSys-ComputerArch Notes

Static course notes for **实时计算系统与计算机体系结构** / **Real-Time Computing System with Computer Architecture**, built with SvelteKit, Svelte 5, mdsvex, MathJax 4, and Pagefind.

## Commands

```bash
bun install
bun run dev
bun run check
bun run test
bun run build
bun run preview
```

Use `bun run build:pages` to build and verify the GitHub Pages base path `/RTComSys-ComputerArch.md/`.

## Writing

Notes live in `content/`. Use ordinary `.md` files by default and `.svx` only when a page needs Svelte components. Images can stay beside a note in a matching `.assets` directory:

```text
content/
├── lectures/
│   ├── lec1.md
│   └── lec1.assets/
└── papers/
```

The first H1 supplies the page title when frontmatter does not define one. Navigation is configured in `site.config.ts` and supports explicit items, nested groups, and generated directories. The same file sets which heading levels appear in the table of contents (`toc.minLevel` / `toc.maxLevel`, defaulting to `2`–`4`).

Editing or adding files under `content/` refreshes the navigation, search and table of contents in the running dev server; no restart is needed.

Supported Markdown includes GFM tables, `$...$` and `$$...$$` mathematics, Mermaid fences, explicit heading IDs, raw HTML, GitHub alerts such as `> [!TIP]`, and `:::tip` containers.

## Deployment

The GitHub Pages workflow builds with Bun, prerenders all routes, generates `llms.txt` and `llms-full.txt`, creates the Pagefind Extended Chinese index, and verifies that project-base URLs do not leak.
