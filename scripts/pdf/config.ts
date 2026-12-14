import siteConfig from "../../site.config.js";

/** SvelteKit 的静态构建输出目录 */
export const BUILD_DIR = "build";
export const OUTPUT_DIR = "pdf-output";
export const OUTPUT_FILE = `${siteConfig.abbreviation}.pdf`;

export const SITE_TITLE = siteConfig.title;
export const SITE_SUBTITLE = siteConfig.titleEn;
export const SITE_KICKER = "RTComSys · Computer Architecture";
export const SITE_URL = `${siteConfig.productionOrigin}${siteConfig.productionBase}`;
export const SITE_BASE = SITE_URL.replace(/\/+$/, "");
export const GITHUB_URL = siteConfig.repository;
export const AUTHOR_URL = siteConfig.authorUrl;
export const AUTHOR_NAME = "Cateds";
export const LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/";

export interface PDFPart {
  label: string;
  match: (pagePath: string) => boolean;
}

/** 分部：首页介绍、课程讲义、Tutorial、往年卷、Agent Skills */
export const PDF_PARTS: PDFPart[] = [
  { label: "介绍", match: (pagePath) => pagePath === "/" },
  { label: "课程讲义", match: (pagePath) => pagePath.startsWith("/lectures/") },
  { label: "Tutorial", match: (pagePath) => pagePath.startsWith("/tutorials/") },
  { label: "往年卷", match: (pagePath) => pagePath.startsWith("/papers/") },
  { label: "Agent Skills", match: (pagePath) => pagePath.startsWith("/skills/") },
];

/** 不纳入 PDF 导出的页面 */
export const SKIP_PAGES = new Set<string>();

export function partIndexOf(pagePath: string): number {
  return PDF_PARTS.findIndex((part) => part.match(pagePath));
}

export function partLabelOf(pagePath: string): string {
  const index = partIndexOf(pagePath);
  return index === -1 ? "其他" : PDF_PARTS[index].label;
}
