<script lang="ts">
  import { base } from "$app/paths";
  import { page } from "$app/state";
  import ClientEnhancements from "$lib/components/ClientEnhancements.svelte";
  import Header from "$lib/components/Header.svelte";
  import SearchModal from "$lib/components/SearchModal.svelte";
  import Sidebar from "$lib/components/Sidebar.svelte";
  import TableOfContents from "$lib/components/TableOfContents.svelte";
  import type { DocumentMeta } from "$lib/content/types";
  import "$lib/styles/global.css";

  let { data, children } = $props();
  let menuOpen = $state(false);
  let searchOpen = $state(false);
  const isHome = $derived(page.url.pathname === `${base}/`);
  const document = $derived(page.data.document as DocumentMeta | undefined);

  $effect(() => {
    page.url.pathname;
    menuOpen = false;
  });
</script>

<Header onMenu={() => (menuOpen = true)} onSearch={() => (searchOpen = true)} />

{#if isHome}
  {@render children()}
{:else}
  <div class="docs-layout">
    <aside class="desktop-sidebar"><Sidebar items={data.sidebar} /></aside>
    <main class="document-main">
      {#if document}<TableOfContents headings={document.headings} />{/if}
      {@render children()}
    </main>
    <aside class="desktop-toc" data-pagefind-ignore>
      {#if document}<TableOfContents headings={document.headings} />{/if}
    </aside>
  </div>
{/if}

{#if menuOpen}
  <div class="mobile-nav-backdrop" role="presentation" onclick={(event) => event.target === event.currentTarget && (menuOpen = false)}>
    <aside class="mobile-nav-panel" aria-label="移动课程目录">
      <div class="mobile-nav-heading">
        <strong>课程目录</strong>
        <button type="button" aria-label="关闭课程目录" onclick={() => (menuOpen = false)}>关闭</button>
      </div>
      <Sidebar items={data.sidebar} mobile />
    </aside>
  </div>
{/if}

<SearchModal bind:open={searchOpen} />
<ClientEnhancements />
