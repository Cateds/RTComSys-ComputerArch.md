/**
 * Image pipeline: `content/**\/*.assets` → `static/` → webp.
 *
 * `content/` stays the single source of truth; the copy under
 * `static/**\/*.assets/` is a build artefact and git ignores the whole path.
 * Every referenced raster image (PNG/JPEG) is converted to webp (quality 85,
 * libwebp through sharp) and the original format is dropped from `static/`, so
 * a page never ships both. The URL map lands in `.temp/images.json`, where the
 * remark plugin (`src/lib/markdown/links.ts`) reads it to rewrite image sources
 * and fill in width/height — no layout shift while the picture loads.
 *
 * Run standalone with `bun scripts/optimize-images.ts`.
 */
import {
  copyFileSync,
  existsSync,
  globSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import sharp from "sharp";

const contentDir = "content";
const staticDir = "static";
const manifestFile = ".temp/images.json";
const rasterExtensions = new Set([".png", ".jpg", ".jpeg"]);
const quality = 85;

export type OptimizedImage = { src: string; width: number; height: number };
export type ImageManifest = Record<string, OptimizedImage>;

function readManifest(): ImageManifest {
  try {
    const parsed: unknown = JSON.parse(readFileSync(manifestFile, "utf8"));
    return parsed && typeof parsed === "object" ? (parsed as ImageManifest) : {};
  } catch {
    return {};
  }
}

function isDirectory(target: string) {
  try {
    return statSync(target).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Collect every image path the content refers to, as a URL path such as
 * `/lectures/lec1.assets/image.png`. Only these get converted: a picture the
 * author has dropped in but not used yet keeps its original format, and a path
 * we fail to recognise just stays as it is instead of breaking.
 */
function collectReferences(): Set<string> {
  const references = new Set<string>();
  for (const file of globSync(`${contentDir}/**/*.{md,svx}`)) {
    const source = file.slice(contentDir.length + 1).split(path.sep).join("/");
    const directory = path.posix.dirname(source);
    const text = readFileSync(file, "utf8");
    const add = (raw: string) => {
      const url = raw
        .trim()
        .replace(/^<|>$/g, "")
        .split(/[?#]/)[0];
      if (!url || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) return;
      const resolved = url.startsWith("/")
        ? url
        : `/${path.posix.normalize(path.posix.join(directory, url))}`;
      references.add(resolved);
    };
    for (const match of text.matchAll(/!\[[^\]]*\]\(\s*([^)\s]+)/g)) add(match[1]);
    for (const match of text.matchAll(/^\s{0,3}\[[^\]]+\]:\s*(\S+)/gm)) add(match[1]);
    for (const match of text.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) add(match[1]);
  }
  return references;
}

/** Remove generated webp copies whose picture is gone or unused again. */
function pruneStale(manifest: ImageManifest, references: Set<string>): number {
  const kept = new Set(Object.values(manifest).map((image) => image.src));
  let pruned = 0;
  for (const file of globSync(`${staticDir}/**/*.webp`)) {
    const relative = path.relative(staticDir, file);
    const url = `/${relative.split(path.sep).join("/")}`;
    if (kept.has(url)) continue;
    const stem = url.replace(/\.webp$/i, "");
    // A picture that is still referenced keeps its webp: a conversion that
    // failed this round must not take the fallback original down with it.
    if ([...rasterExtensions].some((extension) => references.has(stem + extension))) continue;
    const source = path.join(contentDir, relative.replace(/\.webp$/i, ""));
    if (![...rasterExtensions].some((extension) => existsSync(source + extension))) continue;
    rmSync(file, { force: true });
    pruned += 1;
  }
  return pruned;
}

async function runSync(): Promise<ImageManifest> {
  const references = collectReferences();
  const previous = readManifest();
  const manifest: ImageManifest = {};
  let converted = 0;
  let skipped = 0;

  for (const directory of globSync(`${contentDir}/**/*.assets`)) {
    if (!isDirectory(directory)) continue;
    for (const file of globSync(`${directory}/**/*`)) {
      const relative = path.relative(contentDir, file);
      const url = `/${relative.split(path.sep).join("/")}`;
      // A picture may vanish between the glob and the copy (an editor rename, a
      // second sync from a restarted dev server). One missing file must not
      // take the whole sync — or the server — down.
      try {
        if (!statSync(file).isFile()) continue;
        const target = path.join(staticDir, relative);
        mkdirSync(path.dirname(target), { recursive: true });
        const copied = existsSync(target) && statSync(target).mtimeMs >= statSync(file).mtimeMs;
        // copyFileSync, not cpSync: Node's directory copy re-applies the mode
        // with a chmod, which fails when another dev server prunes the file.
        if (!copied) copyFileSync(file, target);

        const extension = path.extname(file).toLowerCase();
        if (!rasterExtensions.has(extension)) continue;
        if (!references.has(url)) continue;

        const webpUrl = `${url.slice(0, -extension.length)}.webp`;
        const webpPath = path.join(staticDir, webpUrl);
        const cached = previous[url];
        const fresh =
          cached && existsSync(webpPath) && statSync(webpPath).mtimeMs >= statSync(file).mtimeMs;
        let dimensions: { width: number; height: number };
        if (fresh) {
          dimensions = { width: cached.width, height: cached.height };
        } else {
          const info = await sharp(file).webp({ quality, effort: 4 }).toFile(webpPath);
          dimensions = { width: info.width, height: info.height };
        }
        manifest[url] = { src: webpUrl, ...dimensions };
        rmSync(target, { force: true });
        if (!fresh) converted += 1;
      } catch (error) {
        skipped += 1;
        console.warn(
          `[images] ${url} 跳过：${error instanceof Error ? error.message : error}`,
        );
      }
    }
  }

  const pruned = pruneStale(manifest, references);
  mkdirSync(path.dirname(manifestFile), { recursive: true });
  writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
  if (converted || pruned || skipped) {
    console.log(
      `[images] 转换 ${converted} 张，清理 ${pruned} 张${skipped ? `，跳过 ${skipped} 张` : ""}`,
    );
  }
  return manifest;
}

let queue: Promise<unknown> = Promise.resolve();

/** Copy every `content/**\/*.assets` picture into `static/` and convert the referenced ones. */
export function syncAssets(): Promise<ImageManifest> {
  const next = queue.then(runSync, runSync);
  queue = next.catch(() => undefined);
  return next;
}

if ((import.meta as { main?: boolean }).main) {
  const manifest = await syncAssets();
  console.log(`[images] ${Object.keys(manifest).length} 张图片已写入 ${manifestFile}`);
}
