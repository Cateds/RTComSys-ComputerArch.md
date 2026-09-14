<script lang="ts">
  import { base } from "$app/paths";

  let {
    onMenu,
    onSearch
  }: {
    onMenu: () => void;
    onSearch: () => void;
  } = $props();

  let theme = $state<"light" | "dark">("light");

  $effect(() => {
    theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  });

  function toggleTheme() {
    theme = theme === "dark" ? "light" : "dark";
    const root = document.documentElement;
    root.classList.add("theme-transition");
    root.dataset.theme = theme;
    localStorage.setItem("theme", theme);
    window.setTimeout(() => root.classList.remove("theme-transition"), 320);
  }
</script>

<header class="site-header" data-pagefind-ignore>
  <div class="header-inner">
    <button class="icon-button menu-button" type="button" aria-label="打开课程目录" onclick={onMenu}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
    </button>

    <a class="brand" href={`${base}/`} aria-label="返回首页">
      <span class="brand-mark">RT</span>
      <span class="brand-copy">
        <strong>RTComSys</strong>
        <small>Computer Architecture</small>
      </span>
    </a>

    <nav class="top-nav" aria-label="主导航">
      <a href={`${base}/`}>首页</a>
      <a href="https://github.com/Cateds/RTComSys-ComputerArch.md" target="_blank" rel="noreferrer">GitHub</a>
      <a href="https://cateds.github.io/" target="_blank" rel="noreferrer">作者</a>
    </nav>

    <div class="header-actions">
      <button class="search-button" type="button" onclick={onSearch}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
        <span>搜索</span>
        <kbd>⌘ K</kbd>
      </button>
      <button class="icon-button" type="button" aria-label={theme === "dark" ? "切换到浅色主题" : "切换到深色主题"} onclick={toggleTheme}>
        {#if theme === "dark"}
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" /></svg>
        {:else}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.2A8.4 8.4 0 0 1 8.8 3.8 8.5 8.5 0 1 0 20.2 15.2Z" /></svg>
        {/if}
      </button>
    </div>
  </div>
</header>
