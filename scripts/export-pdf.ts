/**
 * 把整个站点打印成一份 PDF。
 *
 * 流程与其它课程笔记项目一致：
 *   构建站点 → 启动本地静态服务器 → 用无头 Chromium 抓取每页正文
 *   → 合成带封面和目录的单页 HTML → 按 A4 双栏打印。
 *
 * 用法：
 *   bun run export-pdf              # 先构建再导出
 *   bun run export-pdf --skip-build # 复用已有 build/
 */
import { execFileSync } from "node:child_process";
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";
import { buildHtml, type ArticleData } from "./pdf/build-html.js";
import {
  AUTHOR_NAME,
  AUTHOR_URL,
  BUILD_DIR,
  GITHUB_URL,
  LICENSE_URL,
  OUTPUT_DIR,
  OUTPUT_FILE,
  PDF_PARTS,
  SITE_KICKER,
  SITE_SUBTITLE,
  SITE_TITLE,
  SITE_URL,
  SKIP_PAGES,
  partIndexOf,
  partLabelOf,
} from "./pdf/config.js";
import { rewriteInternalLinks } from "./pdf/rewrite-links.js";

const CONCURRENCY = 4;

const ROOT = path.resolve(BUILD_DIR);
const SITEMAP_PATH = path.join(ROOT, "sitemap.xml");
const OUTPUT_PATH = path.resolve(OUTPUT_DIR, OUTPUT_FILE);

// A4 去掉左右各 2cm 页边距后的打印区宽度（CSS px，1in = 96px）
const PRINTABLE_WIDTH = Math.round(((21 - 2 - 2) / 2.54) * 96);

const SKIP_BUILD = process.argv.includes("--skip-build");
const CI = process.env.CI === "true";
const TAG = process.env.RELEASE_TAG?.trim() || latestTag();

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
};

function latestTag(): string {
  try {
    return (
      execFileSync("git", ["tag", "--sort=-version:refname"], {
        cwd: process.cwd(),
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      })
        .split(/\r?\n/)
        .map((tag) => tag.trim())
        .find(Boolean) ?? ""
    );
  } catch {
    return "";
  }
}

/** 极简静态服务器：支持 clean URL（/lectures/lec1/ → lectures/lec1/index.html） */
function createStaticServer() {
  return http.createServer((request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://localhost");
      const pathname = decodeURIComponent(url.pathname);
      let filePath = path.resolve(ROOT, `.${pathname}`);

      if (filePath !== ROOT && !filePath.startsWith(`${ROOT}${path.sep}`)) {
        response.statusCode = 403;
        response.end("Forbidden");
        return;
      }

      if (existsSync(filePath) && statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!existsSync(filePath) && existsSync(`${filePath}.html`)) {
        filePath = `${filePath}.html`;
      }
      if (!existsSync(filePath) || !statSync(filePath).isFile()) {
        response.statusCode = 404;
        response.end("Not found");
        return;
      }

      response.setHeader(
        "Content-Type",
        MIME_TYPES[path.extname(filePath).toLowerCase()] ?? "application/octet-stream",
      );
      response.setHeader("Cache-Control", "no-store");
      createReadStream(filePath).pipe(response);
    } catch {
      response.statusCode = 500;
      response.end("Internal error");
    }
  });
}

async function main() {
  if (!SKIP_BUILD) {
    console.log("[1/5] Building site...");
    execFileSync(process.execPath, ["run", "build"], {
      stdio: "inherit",
      cwd: process.cwd(),
      env: { ...process.env, DEPLOY_TARGET: "" },
    });
  } else {
    console.log("[1/5] Build skipped (build dir already exists)");
  }
  console.log(`   Release tag: ${TAG || "(none)"}`);

  if (!existsSync(SITEMAP_PATH) || !readFileSync(SITEMAP_PATH, "utf8").trim()) {
    console.error("❌ 找不到 build/sitemap.xml。请先执行构建，或检查 sitemap 路由。");
    process.exit(1);
  }

  console.log("[2/5] Parsing sitemap...");
  const sitemap = readFileSync(SITEMAP_PATH, "utf8");
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
  const pathPrefix = new URL(SITE_URL).pathname;

  interface Task {
    requestPath: string;
    pagePath: string;
    order: number;
  }

  const tasks: Task[] = [];
  const seen = new Set<string>();
  for (const url of urls) {
    const pathname = new URL(url).pathname;
    const relative = pathname.startsWith(pathPrefix) ? pathname.slice(pathPrefix.length) : pathname;
    const route = relative.replace(/^\/+/, "").replace(/\/+$/, "");
    const pagePath = route ? `/${route}` : "/";
    if (seen.has(pagePath)) continue;

    const filePath = route ? path.join(ROOT, route, "index.html") : path.join(ROOT, "index.html");
    if (!existsSync(filePath)) {
      console.log(`   ⚠ 跳过（build 中找不到文件）: ${pathname}`);
      continue;
    }

    seen.add(pagePath);
    tasks.push({
      requestPath: route ? `/${route}/` : "/",
      pagePath,
      order: tasks.length,
    });
  }

  if (tasks.length === 0) {
    console.error("❌ sitemap 里没有可导出的页面。");
    process.exit(1);
  }
  console.log(`   Found ${tasks.length} content pages, path prefix: "${pathPrefix}"`);

  const server = createStaticServer();
  const port = await new Promise<number>((resolve, reject) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address && typeof address === "object") resolve(address.port);
      else reject(new Error("Failed to get server port"));
    });
    server.on("error", reject);
  });
  const origin = `http://127.0.0.1:${port}`;
  console.log(`[3/5] Local server started on ${origin}`);

  console.log(`[4/5] Extracting page content (${CONCURRENCY} workers)...`);
  const browser = await chromium.launch({
    args: CI ? ["--no-sandbox", "--disable-setuid-sandbox"] : [],
  });

  interface ScrapedArticle {
    path: string;
    title: string;
    content: string;
    order: number;
  }

  const scraped: ScrapedArticle[] = [];

  try {
    const queue = tasks.slice();
    let done = 0;

    async function scrapeWorker(workerId: number) {
      let task: Task | undefined;
      while ((task = queue.shift())) {
        done += 1;
        const label = `[${String(done).padStart(2, "0")}/${tasks.length}] W${workerId}`;
        const page = await browser.newPage();

        try {
          await page.goto(`${origin}${task.requestPath}`, {
            waitUntil: "networkidle",
            timeout: 30_000,
          });
          await page.evaluate(() => document.fonts.ready.then(() => undefined));

          const data = await page.evaluate((basePrefix: string) => {
            const article = document.querySelector<HTMLElement>(".doc-content");
            if (!article) return null;

            const clone = article.cloneNode(true) as HTMLElement;

            clone
              .querySelectorAll("script, style, button, .copy-code, .heading-anchor")
              .forEach((element) => element.remove());

            // 折叠块在 PDF 里全部展开
            clone.querySelectorAll("details").forEach((element) => {
              element.setAttribute("open", "");
            });

            // 图片改成根路径，合并后的页面仍然能从同一个静态服务器加载
            clone.querySelectorAll("img").forEach((image) => {
              const src = image.getAttribute("src");
              if (src && !/^(?:https?:|data:)/i.test(src)) {
                try {
                  let srcPath = new URL(src, document.baseURI).pathname;
                  if (basePrefix && srcPath.startsWith(basePrefix)) {
                    srcPath = srcPath.slice(basePrefix.length - 1);
                  }
                  image.setAttribute("src", srcPath);
                } catch {
                  // 保留原值
                }
              }
              image.removeAttribute("loading");
              image.removeAttribute("decoding");
            });

            // 标题由 PDF 模板单独渲染
            clone.querySelector("h1")?.remove();

            // 单独的图片改成 figure，打印时整块一起移动，避免被栏底裁切
            clone.querySelectorAll("p").forEach((paragraph) => {
              const images = paragraph.querySelectorAll("img");
              if (images.length !== 1 || paragraph.children.length !== 1) return;
              if (paragraph.textContent?.trim()) return;
              const figure = document.createElement("figure");
              figure.className = "pdf-image";
              figure.append(images[0]);
              paragraph.replaceWith(figure);
            });

            const title =
              document.querySelector(".page-head h1")?.textContent ??
              document.title.split(" · ")[0] ??
              "";

            return {
              title: title.replace(/[\u200B-\u200D\uFEFF]/g, "").trim(),
              content: clone.innerHTML,
            };
          }, pathPrefix);

          if (data?.content) {
            scraped.push({
              path: task.pagePath,
              title: data.title,
              content: data.content,
              order: task.order,
            });
            console.log(`${label} ${task.pagePath} ✓`);
          } else {
            console.log(`${label} ${task.pagePath} (empty)`);
          }
        } catch (error) {
          console.log(`${label} ${task.pagePath} ✗ ${(error as Error).message}`);
        } finally {
          await page.close();
        }
      }
    }

    await Promise.all(Array.from({ length: CONCURRENCY }, (_, index) => scrapeWorker(index + 1)));
    console.log(`\n   Extracted ${scraped.length}/${tasks.length} articles.`);

    const included = scraped.filter((article) => !SKIP_PAGES.has(article.path));
    const unmatched = included.filter((article) => partIndexOf(article.path) === -1);
    if (unmatched.length > 0) {
      console.log(`   ⚠ 未匹配到分部，归入「其他」: ${unmatched.map((a) => a.path).join(", ")}`);
    }

    included.sort((a, b) => {
      const partA = partIndexOf(a.path);
      const partB = partIndexOf(b.path);
      const normalizedA = partA === -1 ? PDF_PARTS.length : partA;
      const normalizedB = partB === -1 ? PDF_PARTS.length : partB;
      return normalizedA - normalizedB || a.order - b.order;
    });

    if (included.length === 0) {
      console.error("❌ 没有抓取到任何正文。");
      process.exit(1);
    }

    const articles: ArticleData[] = included.map((article) => ({
      path: article.path,
      title: article.title,
      content: article.content,
      part: partLabelOf(article.path),
    }));

    rewriteInternalLinks(articles);

    console.log("[5/5] Generating PDF...");
    const cssDir = path.join(ROOT, "_app", "immutable", "assets");
    const cssHrefs = readdirSync(cssDir)
      .filter((file) => file.endsWith(".css"))
      .sort()
      .map((file) => `/_app/immutable/assets/${file}`);

    const html = buildHtml(articles, {
      siteTitle: SITE_TITLE,
      siteSubtitle: SITE_SUBTITLE,
      kicker: SITE_KICKER,
      tag: TAG,
      siteUrl: SITE_URL,
      githubUrl: GITHUB_URL,
      authorUrl: AUTHOR_URL,
      authorName: AUTHOR_NAME,
      licenseUrl: LICENSE_URL,
      parts: PDF_PARTS,
      cssHrefs,
    });

    mkdirSync(OUTPUT_DIR, { recursive: true });

    const tempHtmlPath = path.join(ROOT, "__pdf_render.html");
    writeFileSync(tempHtmlPath, html);

    const pdfPage = await browser.newPage();
    await pdfPage.setViewportSize({
      width: PRINTABLE_WIDTH,
      height: Math.round(((29.7 - 2 - 2) / 2.54) * 96),
    });

    try {
      await pdfPage.goto(`${origin}/__pdf_render.html`, {
        waitUntil: "networkidle",
        timeout: 120_000,
      });
      await pdfPage.evaluate(() => document.fonts.ready.then(() => undefined));
      await pdfPage.waitForTimeout(600);

      await pdfPage.evaluate(async () => {
        await Promise.all(
          Array.from(document.images).map((image) => {
            if (image.complete) return Promise.resolve();
            return new Promise<void>((resolve) => {
              image.addEventListener("load", () => resolve(), { once: true });
              image.addEventListener("error", () => resolve(), { once: true });
              setTimeout(resolve, 5_000);
            });
          }),
        );
      });

      const overflow = await pdfPage.evaluate((printableWidth: number) => {
        const offenders: string[] = [];
        const seenLabels = new Set<string>();

        for (const element of Array.from(document.querySelectorAll<HTMLElement>(".a-content *"))) {
          const rect = element.getBoundingClientRect();
          if (rect.width <= 0 || rect.right <= printableWidth + 1) continue;

          const className =
            typeof element.className === "string"
              ? (element.className.split(/\s+/).filter(Boolean)[0] ?? "")
              : "";
          const label = `<${element.tagName.toLowerCase()}${className ? `.${className}` : ""}>`;
          if (seenLabels.has(label)) continue;
          seenLabels.add(label);
          offenders.push(`${label} 宽 ${Math.round(rect.width)}px`);
          if (offenders.length >= 8) break;
        }

        return { scrollWidth: document.documentElement.scrollWidth, offenders };
      }, PRINTABLE_WIDTH);

      if (overflow.scrollWidth > PRINTABLE_WIDTH) {
        console.log(
          `   ⚠ 页面宽度 ${overflow.scrollWidth}px 超出打印区 ${PRINTABLE_WIDTH}px，PDF 可能被整体缩小`,
        );
        for (const item of overflow.offenders) console.log(`      - ${item}`);
      }

      await pdfPage.pdf({
        path: OUTPUT_PATH,
        format: "A4",
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: "<div></div>",
        footerTemplate: `<div style="width:100%;text-align:center;color:#7b8983;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:8pt;">
          - <span class="pageNumber"></span> -
        </div>`,
        margin: { top: "2cm", bottom: "2cm", left: "2cm", right: "2cm" },
      });
    } finally {
      await pdfPage.close();
      try {
        unlinkSync(tempHtmlPath);
      } catch {
        // 临时文件可能已经被清理
      }
    }

    const size = (statSync(OUTPUT_PATH).size / 1024 / 1024).toFixed(1);
    console.log(`\n✅ PDF saved: ${OUTPUT_PATH} (${size} MB)`);
  } finally {
    await browser.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

main().catch((error) => {
  console.error("\n❌ Fatal:", error);
  process.exit(1);
});
