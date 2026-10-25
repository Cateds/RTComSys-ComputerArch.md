# Agent skills

Each directory here is a portable skill: a `SKILL.md` plus optional
`scripts/`, `references/`, and `assets/`. The human introduction page lives at
`content/skills/<name>.md`; the build pairs the two by directory/file name and
fails if either side is missing.

```text
skills/<name>/SKILL.md          agent instructions
content/skills/<name>.md        human introduction page
static/skills/<name>.zip        generated download, not committed
```

Install one with:

```bash
npx skills add Cateds/RTComSys-ComputerArch.md --skill <name>
```

Or install the generated archive directly:

```bash
npx skills add https://cateds.github.io/RTComSys-ComputerArch.md/skills/<name>.zip
```

`bun run dev` and `bun run build` regenerate the archives. Hidden files,
`node_modules`, build output directories, and symlinks are skipped, so keep
secrets and local caches out of a skill directory.
