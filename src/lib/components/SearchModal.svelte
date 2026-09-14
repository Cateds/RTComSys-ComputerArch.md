<script lang="ts">
  import { base } from "$app/paths";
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
  let input = $state<HTMLInputElement>();
  let searchApi: any;

  async function ensureSearch() {
    if (searchApi) return searchApi;
    try {
      searchApi = await import(/* @vite-ignore */ `${base}/pagefind/pagefind.js`);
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
    const response = await api.search(value);
    results = await Promise.all(response.results.slice(0, 10).map((result: any) => result.data()));
    status = results.length ? `${results.length} 个结果` : "没有找到相关内容";
  }

  $effect(() => {
    const value = query;
    const timeout = window.setTimeout(() => runSearch(value), 120);
    return () => window.clearTimeout(timeout);
  });

  $effect(() => {
    if (open) window.setTimeout(() => input?.focus(), 0);
  });

  onMount(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        open = true;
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
  <div class="search-backdrop" role="presentation" onclick={(event) => event.target === event.currentTarget && (open = false)}>
    <div class="search-modal" role="dialog" aria-modal="true" aria-label="站内搜索" tabindex="-1" onkeydown={trapFocus}>
      <div class="search-input-wrap">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
        <input bind:this={input} bind:value={query} aria-label="搜索课程笔记" placeholder="搜索课程笔记…" />
        <button type="button" onclick={() => (open = false)} aria-label="关闭搜索">ESC</button>
      </div>
      <p class="search-status" aria-live="polite">{status || "输入关键词开始搜索"}</p>
      <div class="search-results">
        {#each results as result}
          <a href={`${base}${result.url.replace(base, "")}`} onclick={() => (open = false)}>
            <strong>{result.meta.title ?? "未命名页面"}</strong>
            <span>{@html result.excerpt}</span>
          </a>
        {/each}
      </div>
    </div>
  </div>
{/if}
