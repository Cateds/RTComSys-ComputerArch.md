import { readFileSync } from "node:fs";
import type { PDFPart } from "./config.js";

interface BuildHtmlOptions {
  siteTitle: string;
  siteSubtitle: string;
  kicker: string;
  tag: string;
  siteUrl: string;
  githubUrl: string;
  authorUrl: string;
  authorName: string;
  licenseUrl: string;
  parts: PDFPart[];
  /** 站点构建出来的样式表，用于复用站点的字体、代码高亮和正文样式 */
  cssHrefs: string[];
}

interface ArticleData {
  /** 站内路由，例如 /lectures/lec1 */
  path: string;
  title: string;
  content: string;
  /** 所属分部（PDFPart.label），用于目录分组和分节标签 */
  part: string;
}

const PDF_STYLES = readFileSync(new URL("./styles.css", import.meta.url), "utf8");

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function buildHtml(articles: ArticleData[], opts: BuildHtmlOptions): string {
  let tocHtml = "";
  let groupIndex = 0;
  for (const part of opts.parts) {
    const partArticles = articles
      .map((article, index) => ({ article, index }))
      .filter(({ article }) => article.part === part.label);

    if (partArticles.length === 0) continue;
    groupIndex += 1;

    tocHtml += `<section class="toc-group">
    <h3><span class="toc-index">${String(groupIndex).padStart(2, "0")}</span>${escapeHtml(part.label)}</h3>
    <ul>`;
    for (const { article, index } of partArticles) {
      tocHtml += `<li><a href="#page-${index}"><span>${escapeHtml(article.title || "(无标题)")}</span><span class="toc-dots"></span></a></li>`;
    }
    tocHtml += `</ul>
  </section>`;
  }

  let articlesHtml = "";
  for (let i = 0; i < articles.length; i++) {
    const article = articles[i];
    const previous = articles[i - 1];
    const partLabel = previous?.part === article.part ? undefined : article.part;
    articlesHtml += `
  <article class="article" id="page-${i}">
    ${partLabel ? `<p class="part-label"><span aria-hidden="true"></span>${escapeHtml(partLabel)}</p>` : ""}
    <h1 class="a-title">${escapeHtml(article.title || "")}</h1>
    <div class="doc-content a-content">
      ${article.content}
    </div>
  </article>\n`;
  }

  const date = new Date().toISOString().slice(0, 10);
  const subtitle = `${opts.siteSubtitle}${opts.tag ? ` · ${opts.tag}` : ""}`;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="color-scheme" content="light">
<title>${escapeHtml(opts.siteTitle)}</title>
${opts.cssHrefs.map((href) => `<link rel="stylesheet" href="${escapeHtml(href)}">`).join("\n")}
<style>
${PDF_STYLES}
</style>
</head>
<body>
  <section class="cover">
    <div class="cover-body">
      <p class="kicker">${escapeHtml(opts.kicker)}</p>
      <h1>${escapeHtml(opts.siteTitle)}</h1>
      <p class="sub">${escapeHtml(subtitle)}</p>
      <div class="cover-rule" aria-hidden="true"><span></span></div>
      <p class="author">by ${escapeHtml(opts.authorName)}</p>
      <p class="date">${date}</p>
      <p class="license">
        <a href="${opts.licenseUrl}">CC BY-SA 4.0</a>
        <span>· 允许分享与改编，需署名并以相同方式共享</span>
      </p>
      <div class="links">
        <a href="${opts.siteUrl}">
          <svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
          在线阅读
        </a>
        <a href="${opts.githubUrl}">
          <svg viewBox="0 0 24 24"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/></svg>
          GitHub
        </a>
        <a href="${opts.authorUrl}">
          <svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          ${escapeHtml(opts.authorName)}
        </a>
      </div>
    </div>
    <p class="cover-foot">Lecture Notes · Glasgow College, UESTC</p>
  </section>

  <section class="toc">
    <p class="toc-kicker">Contents</p>
    <h2>目录</h2>
    ${tocHtml}
  </section>

  ${articlesHtml}
</body>
</html>`;
}

export type { ArticleData, BuildHtmlOptions };
