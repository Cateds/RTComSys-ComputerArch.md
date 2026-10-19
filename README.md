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

At dev and build time those pictures are copied to `static/` (gitignored) and every referenced PNG/JPEG is converted to webp at quality 85 with sharp. The original stays in `content/`; the page gets the webp URL plus `width`/`height`, `loading="lazy"` and `decoding="async"` (no layout shift while a picture loads). Both markdown images and raw `<img>` tags are rewritten:

```md
![系统结构](lec1.assets/system.png)
<img src="lec1.assets/system.png" alt="系统结构" style="zoom: 50%" />
```

Pictures no note references yet are copied as-is and keep their format, so you can drop a whole export into `.assets/` while writing. The URL map is written to `.temp/images.json`; `bun scripts/optimize-images.ts` runs the same pass by hand. Nothing generated here reaches git: `static/**/*.assets/` and `.temp/` are both ignored.

The first H1 supplies the page title when frontmatter does not define one. Navigation is configured in `site.config.ts` and supports explicit items, nested groups, and generated directories. The same file sets which heading levels appear in the table of contents (`toc.minLevel` / `toc.maxLevel`, defaulting to `2`–`4`).

Editing or adding files under `content/` refreshes the navigation, search and table of contents in the running dev server; no restart is needed.

Supported Markdown includes GFM tables, `$...$` and `$$...$$` mathematics, Mermaid fences, explicit heading IDs, raw HTML, GitHub alerts such as `> [!TIP]`, and `:::tip` containers.

## Deployment

The GitHub Pages workflow builds with Bun, prerenders all routes, generates `llms.txt` and `llms-full.txt`, creates the Pagefind Extended Chinese index, and verifies that project-base URLs do not leak.
