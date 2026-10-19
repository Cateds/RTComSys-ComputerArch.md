<script lang="ts">
  import { asset } from "$app/paths";
  import { goto } from "$app/navigation";
  import type { AssetPath } from "$app/types";
  import { onMount } from "svelte";

  type SearchResult = {
    url: string;
    meta: { title?: string };
    excerpt: string;
  };

  let { open = $bindable(false) }: { open: boolean } = $props();
  let query = $state("");
  let results = $state<SearchResult[]>([]);
  let status = $state("");
  let searching = $state(false);
  let activeIndex = $state(0);
  let shortcut = $state("⌘ K");
  let input = $state<HTMLInputElement>();
  let list = $state<HTMLElement>();
  let searchApi: any;
  let previousFocus: HTMLElement | null = null;

  async function ensureSearch() {
    if (searchApi) return searchApi;
    try {
      // pagefind 的索引由 `bun run build` 里的 pagefind 生成，sync 时 static/ 里
      // 还没有它，所以类型里列不出这个路径；运行时它一定在构建产物里。
      searchApi = await import(/* @vite-ignore */ asset("pagefind/pagefind.js" as AssetPath));
      await searchApi.init();
      return searchApi;
    } catch {
      status = "开发模式没有搜索索引。运行 bun run preview 查看完整搜索。";
    }
  }

  async function runSearch(value: string) {
    if (!value.trim()) {
      results = [];
      status = "";
      return;
    }
    const api = await ensureSearch();
    if (!api) return;
    searching = true;
    try {
      const response = await api.search(value);
      results = await Promise.all(
        response.results.slice(0, 10).map((result: any) => result.data()),
      );
      status = results.length ? `${results.length} 个结果` : "没有找到相关内容";
    } finally {
      searching = false;
    }
  }

  /** pagefind 存的是构建后页面里的 URL，本来就已经带上部署 base。 */
  function resultHref(url: string) {
    return url;
  }

  function scrollActiveIntoView() {
    list
      ?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }

  function moveActive(step: number) {
    if (!results.length) return;
    activeIndex = (activeIndex + step + results.length) % results.length;
    scrollActiveIntoView();
  }

  function openActive() {
    const result = results[activeIndex];
    if (!result) return;
    open = false;
    goto(resultHref(result.url));
  }

  function onInputKeydown(event: KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === "Home" && results.length) {
      event.preventDefault();
      activeIndex = 0;
      scrollActiveIntoView();
    } else if (event.key === "End" && results.length) {
      event.preventDefault();
      activeIndex = results.length - 1;
      scrollActiveIntoView();
    } else if (event.key === "Enter") {
      event.preventDefault();
      openActive();
    }
  }

  $effect(() => {
    const value = query;
    const timeout = window.setTimeout(() => runSearch(value), 120);
    return () => window.clearTimeout(timeout);
  });

  $effect(() => {
    results;
    activeIndex = 0;
  });

  // While the dialog is open: lock the page behind it and remember where focus was.
  $effect(() => {
    if (!open) return;
    previousFocus = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    root.setAttribute("data-search-open", "");
    const frame = requestAnimationFrame(() => input?.focus());
    return () => {
      cancelAnimationFrame(frame);
      root.removeAttribute("data-search-open");
      requestAnimationFrame(() => {
        if (previousFocus?.isConnected) previousFocus.focus();
        previousFocus = null;
      });
    };
  });

  onMount(() => {
    shortcut = /mac|iphone|ipad/i.test(navigator.platform) ? "⌘ K" : "Ctrl K";
    const listener = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        open = !open;
      }
      if (event.key === "Escape") open = false;
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  });

  function trapFocus(event: KeyboardEvent) {
    if (event.key !== "Tab") return;
    const modal = event.currentTarget as HTMLElement;
    const focusable = [...modal.querySelectorAll<HTMLElement>("a[href], button, input")];
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }
</script>

{#if open}
  <div
    class="search-backdrop"
    role="presentation"
    onclick={(event) => event.target === event.currentTarget && (open = false)}
  >
    <div
      class="search-modal"
      role="dialog"
      aria-modal="true"
      aria-label="站内搜索"
      tabindex="-1"
      onkeydown={trapFocus}
    >
      <div class="search-input-wrap">
        <svg viewBox="0 0 24 24" aria-hidden="true"
          ><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg
        >
        <input
          bind:this={input}
          bind:value={query}
          aria-label="搜索课程笔记"
          placeholder="搜索课程笔记…"
          autocomplete="off"
          spellcheck="false"
          role="combobox"
          aria-expanded="true"
          aria-controls="search-results"
          aria-activedescendant={results.length ? `search-result-${activeIndex}` : undefined}
          onkeydown={onInputKeydown}
        />
        {#if query}
          <button
            class="search-clear"
            type="button"
            aria-label="清空搜索"
            onclick={() => {
              query = "";
              input?.focus();
            }}>×</button
          >
        {/if}
        <button class="search-close" type="button" onclick={() => (open = false)}>ESC</button>
      </div>
      <p class="search-status" aria-live="polite">
        {searching ? "搜索中…" : status || "输入关键词开始搜索"}
      </p>
      <div class="search-results" id="search-results" role="listbox" aria-label="搜索结果" bind:this={list}>
        {#each results as result, index (result.url)}
          <a
            id={`search-result-${index}`}
            data-index={index}
            class="search-result"
            class:active={index === activeIndex}
            role="option"
            aria-selected={index === activeIndex}
            href={resultHref(result.url)}
            onclick={() => (open = false)}
            onpointerenter={() => (activeIndex = index)}
          >
            <strong>{result.meta.title ?? "未命名页面"}</strong>
            <span>{@html result.excerpt}</span>
          </a>
        {/each}
      </div>
      <div class="search-hints">
        <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
        <span><kbd>↵</kbd> 打开</span>
        <span><kbd>{shortcut}</kbd> 唤起</span>
        <span><kbd>Esc</kbd> 关闭</span>
      </div>
    </div>
  </div>
{/if}
