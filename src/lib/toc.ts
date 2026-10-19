import type { Heading } from "#lib/content/types.js";
import siteConfig from "../../site.config";

const toc = siteConfig.toc as { minLevel?: number; maxLevel?: number } | undefined;

export const tocLevels = {
  min: toc?.minLevel ?? 2,
  max: toc?.maxLevel ?? 4,
} as const;

/** Headings that appear in the table of contents, on every viewport. */
export function visibleHeadings(headings: Heading[]) {
  return headings.filter(
    (heading) => heading.depth >= tocLevels.min && heading.depth <= tocLevels.max,
  );
}

export function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function smoothScrollTo(top: number) {
  window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

/** Distance from the viewport top that a heading must cross to count as "being read". */
function readingLine() {
  const header = document.querySelector<HTMLElement>(".site-header");
  const bar = document.querySelector<HTMLElement>(".page-toc-bar");
  const headerHeight = header?.getBoundingClientRect().height ?? 0;
  const barHeight =
    bar && getComputedStyle(bar).display !== "none" ? bar.getBoundingClientRect().height : 0;
  return headerHeight + barHeight + 30;
}

export type TocTracker = {
  getIds: () => string[];
  setActive: (id: string) => void;
};

/**
 * Watches the headings of the current document and reports which one is being
 * read. Drives both the desktop table of contents and the mobile contents bar
 * from a single set of listeners.
 */
export function createTocTracker({ getIds, setActive }: TocTracker) {
  let frame = 0;
  let last = "";
  let stopped = false;

  const update = () => {
    frame = 0;
    if (stopped) return;
    const elements = getIds()
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => Boolean(element));
    if (!elements.length) return;

    const line = readingLine();
    let current = elements[0].id;
    for (const element of elements) {
      if (element.getBoundingClientRect().top <= line) current = element.id;
      else break;
    }

    const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (bottom) current = elements[elements.length - 1].id;

    if (current !== last) {
      last = current;
      setActive(current);
    }
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  const content = document.querySelector(".doc-content");
  const observer = new ResizeObserver(schedule);
  if (content) observer.observe(content);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  window.addEventListener("pageshow", schedule);
  schedule();

  return () => {
    stopped = true;
    if (frame) cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    window.removeEventListener("pageshow", schedule);
  };
}
