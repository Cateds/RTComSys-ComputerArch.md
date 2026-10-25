<script lang="ts">
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { isCurrent } from "#lib/paths.js";
  import ClientEnhancements from "#lib/components/ClientEnhancements.svelte";
  import Header from "#lib/components/Header.svelte";
  import MobileTableOfContents from "#lib/components/MobileTableOfContents.svelte";
  import SearchModal from "#lib/components/SearchModal.svelte";
  import Sidebar from "#lib/components/Sidebar.svelte";
  import TableOfContents from "#lib/components/TableOfContents.svelte";
  import type { DocumentMeta } from "#lib/content/types.js";
  import { createTocTracker, visibleHeadings } from "#lib/toc.js";
  import siteConfig from "../../site.config";
  import "#lib/styles/global.css";

  let { data, children } = $props();
  let menuOpen = $state(false);
  let searchOpen = $state(false);
  let activeHeading = $state("");
  let menuPanel = $state<HTMLElement>();

  const isHome = $derived(isCurrent("/"));
  const isError = $derived(Boolean(page.error));
  const documentMeta = $derived(page.data.document as DocumentMeta | undefined);
  const tocHeadings = $derived(documentMeta ? visibleHeadings(documentMeta.headings) : []);

  // One tracker drives the desktop table of contents and the mobile contents bar.
  $effect(() => {
    const headings = tocHeadings;
    activeHeading = headings[0]?.id ?? "";
    if (!headings.length) return;
    return createTocTracker({
      getIds: () => tocHeadings.map((heading) => heading.id),
      setActive: (id) => (activeHeading = id),
    });
  });

  $effect(() => {
    page.url.pathname;
    menuOpen = false;
    searchOpen = false;
  });

  $effect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-menu-open", menuOpen);
    return () => root.removeAttribute("data-menu-open");
  });

  $effect(() => {
    const media = matchMedia("(min-width: 801px)");
    const onChange = () => {
      if (media.matches) menuOpen = false;
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  });

  $effect(() => {
    const listener = () => (searchOpen = true);
    window.addEventListener("open-search", listener);
    return () => window.removeEventListener("open-search", listener);
  });

  function openMenu() {
    menuOpen = true;
    requestAnimationFrame(() => menuPanel?.focus());
  }

  function closeMenu(restoreFocus = true) {
    menuOpen = false;
    if (restoreFocus) document.querySelector<HTMLElement>(".menu-button")?.focus();
  }

  function onMenuKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu();
      return;
    }
    if (event.key !== "Tab" || !menuPanel) return;
    const focusable = [
      ...menuPanel.querySelectorAll<HTMLElement>("a[href], button, summary"),
    ].filter((element) => element.offsetParent !== null);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
</script>

<a class="skip-link" href="#main-content">跳到正文</a>

<svelte:head>
  <link
    rel="alternate"
    type="application/rss+xml"
    title={`${siteConfig.title} · RSS`}
    href={resolve("/rss.xml")}
  />
</svelte:head>

<Header
  open={menuOpen}
  onMenu={() => (menuOpen ? closeMenu(false) : openMenu())}
  onSearch={() => (searchOpen = true)}
/>

{#if isError}
  <main class="error-shell" id="main-content">{@render children()}</main>
{:else if isHome}
  {@render children()}
{:else}
  <div class="docs-layout">
    <aside class="desktop-sidebar" data-pagefind-ignore>
      <Sidebar items={data.sidebar} />
    </aside>
    <div class="document-column">
      {#if tocHeadings.length}
        <MobileTableOfContents
          headings={tocHeadings}
          title={documentMeta?.title ?? ""}
          active={activeHeading}
          onselect={(id) => (activeHeading = id)}
        />
      {/if}
      <main class="document-main" id="main-content">{@render children()}</main>
    </div>
    <aside class="desktop-toc" data-pagefind-ignore data-toc-scroll>
      <TableOfContents
        headings={tocHeadings}
        active={activeHeading}
        onselect={(id) => (activeHeading = id)}
      />
    </aside>
  </div>
{/if}

<div
  class="mobile-nav-backdrop"
  class:open={menuOpen}
  role="presentation"
  onclick={(event) => event.target === event.currentTarget && closeMenu()}
>
  <div
    class="mobile-nav-panel"
    id="course-navigation"
    role="dialog"
    aria-modal="true"
    aria-label="课程导航"
    tabindex="-1"
    inert={!menuOpen}
    bind:this={menuPanel}
    onkeydown={onMenuKeydown}
  >
    <div class="mobile-nav-heading">
      <strong>课程导航</strong>
      <button type="button" aria-label="关闭课程导航" onclick={() => closeMenu()}>关闭</button>
    </div>
    <nav class="mobile-nav-links" aria-label="主导航">
      <a href={resolve("/")}>首页</a>
      {#if siteConfig.repository}
        <a href={siteConfig.repository} target="_blank" rel="noreferrer">GitHub</a>
      {/if}
      {#if siteConfig.authorUrl}
        <a href={siteConfig.authorUrl} target="_blank" rel="noreferrer">作者主页</a>
      {/if}
    </nav>
    <Sidebar items={data.sidebar} mobile />
  </div>
</div>

<SearchModal bind:open={searchOpen} />
<ClientEnhancements />
