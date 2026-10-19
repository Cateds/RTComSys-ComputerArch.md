<script lang="ts">
  import type { Heading } from "#lib/content/types.js";
  import { smoothScrollTo } from "#lib/toc.js";

  let {
    headings,
    active = "",
    onselect,
  }: {
    headings: Heading[];
    active?: string;
    onselect?: (id: string) => void;
  } = $props();

  let list = $state<HTMLUListElement>();

  // Keep the active entry inside the visible part of the scrolling sidebar.
  $effect(() => {
    const id = active;
    const container = list?.closest<HTMLElement>("[data-toc-scroll]");
    if (!id || !container || !list) return;
    const item = [...list.querySelectorAll<HTMLElement>("li[data-toc-id]")].find(
      (element) => element.dataset.tocId === id,
    );
    if (!item) return;

    const containerRect = container.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    const offset = itemRect.top - containerRect.top - (containerRect.height - itemRect.height) / 2;
    if (Math.abs(offset) < 16) return;
    container.scrollBy({
      top: offset,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  });
</script>

{#if headings.length}
  <nav class="page-toc" aria-labelledby="page-toc-label">
    <p id="page-toc-label">本页目录</p>
    <ul bind:this={list}>
      {#each headings as heading}
        <li
          data-toc-id={heading.id}
          data-depth={heading.depth}
          class:active={active === heading.id}
          style={`--toc-depth:${heading.depth - 2}`}
        >
          <a
            href={`#${heading.id}`}
            aria-current={active === heading.id ? "true" : undefined}
            onclick={() => onselect?.(heading.id)}>{heading.text}</a
          >
        </li>
      {/each}
    </ul>
    <button class="page-toc-top" type="button" onclick={() => smoothScrollTo(0)}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V4m-4 3.5 4-4 4 4" /></svg>
      回到顶部
    </button>
  </nav>
{/if}
