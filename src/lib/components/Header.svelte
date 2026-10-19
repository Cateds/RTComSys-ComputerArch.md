<script lang="ts">
  import { resolve } from "$app/paths";
  import { onMount } from "svelte";
  import siteConfig from "../../../site.config";

  let {
    open = false,
    onMenu,
    onSearch,
  }: {
    open?: boolean;
    onMenu: () => void;
    onSearch: () => void;
  } = $props();

  let theme = $state<"light" | "dark">("light");
  let shortcut = $state("⌘ K");

  function applyTheme(next: "light" | "dark", persist: boolean) {
    const root = document.documentElement;
    const commit = () => {
      root.dataset.theme = next;
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", next === "dark" ? "#141716" : "#f7faf8");
      if (persist) localStorage.setItem("theme", next);
    };

    const startViewTransition = (
      document as Document & {
        startViewTransition?: (callback: () => void) => unknown;
      }
    ).startViewTransition;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    // A view transition crossfades the whole page, so nothing (code colours,
    // gradient headings, blurred surfaces) snaps while the palette changes.
    if (!reduced && typeof startViewTransition === "function") {
      startViewTransition.call(document, commit);
      return;
    }

    root.classList.add("theme-transition");
    commit();
    window.setTimeout(() => root.classList.remove("theme-transition"), 320);
  }

  onMount(() => {
    theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    shortcut = /mac|iphone|ipad/i.test(navigator.platform) ? "⌘ K" : "Ctrl K";

    // Follow the system preference until the reader picks a theme themselves.
    const media = matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = (event: MediaQueryListEvent) => {
      if (localStorage.getItem("theme")) return;
      const next = event.matches ? "dark" : "light";
      theme = next;
      applyTheme(next, false);
    };
    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  });

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    theme = next;
    applyTheme(next, true);
  }
</script>

<header class="site-header" data-pagefind-ignore>
  <div class="header-inner">
    <button
      class="icon-button menu-button"
      type="button"
      aria-label={open ? "关闭课程导航" : "打开课程导航"}
      aria-expanded={open}
      aria-controls="course-navigation"
      onclick={onMenu}
    >
      <svg class="open-menu" viewBox="0 0 24 24" aria-hidden="true"
        ><path d="M4 7h16M4 12h16M4 17h16" /></svg
      >
      <svg class="close-menu" viewBox="0 0 24 24" aria-hidden="true"
        ><path d="m6 6 12 12M18 6 6 18" /></svg
      >
    </button>

    <a class="brand" href={resolve("/")} aria-label={`返回首页：${siteConfig.title}`}>
      <svg class="brand-mark" viewBox="0 0 36 24" aria-hidden="true">
        <path class="mark-rail" d="M1 19.5h34" />
        <path class="mark-trace" d="M4 19.5V9h7v10.5h6V9h7v10.5" />
        <path class="mark-deadline" d="M30 4.5v15" />
        <circle class="mark-node" cx="4" cy="19.5" r="2.2" />
      </svg>
      <span class="brand-copy">
        <strong>实时计算系统</strong>
        <small>Computer Architecture</small>
      </span>
    </a>

    <nav class="top-nav" aria-label="主导航">
      <a href={resolve("/")}>首页</a>
      {#if siteConfig.repository}
        <a href={siteConfig.repository} target="_blank" rel="noreferrer">GitHub</a>
      {/if}
      {#if siteConfig.authorUrl}
        <a href={siteConfig.authorUrl} target="_blank" rel="noreferrer">作者</a>
      {/if}
    </nav>

    <div class="header-actions">
      <button class="search-button" type="button" onclick={onSearch}>
        <svg viewBox="0 0 24 24" aria-hidden="true"
          ><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg
        >
        <span>搜索</span>
        <kbd>{shortcut}</kbd>
      </button>
      <button
        class="icon-button"
        type="button"
        aria-label={theme === "dark" ? "切换到浅色主题" : "切换到深色主题"}
        onclick={toggleTheme}
      >
        {#if theme === "dark"}
          <svg viewBox="0 0 24 24" aria-hidden="true"
            ><circle cx="12" cy="12" r="4" /><path
              d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"
            /></svg
          >
        {:else}
          <svg viewBox="0 0 24 24" aria-hidden="true"
            ><path d="M20.2 15.2A8.4 8.4 0 0 1 8.8 3.8 8.5 8.5 0 1 0 20.2 15.2Z" /></svg
          >
        {/if}
      </button>
    </div>
  </div>
  <div class="header-progress" aria-hidden="true"><span></span></div>
</header>
