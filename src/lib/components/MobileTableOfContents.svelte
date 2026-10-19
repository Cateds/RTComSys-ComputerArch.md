<script lang="ts">
  import { page } from "$app/state";
  import type { Heading } from "#lib/content/types.js";
  import { smoothScrollTo } from "#lib/toc.js";

  let {
    headings,
    title = "",
    active = "",
    onselect,
  }: {
    headings: Heading[];
    title?: string;
    active?: string;
    onselect?: (id: string) => void;
  } = $props();

  let details = $state<HTMLDetailsElement>();
  const current = $derived(headings.find((heading) => heading.id === active));
  const label = $derived(current?.text || title);

  function close(restoreFocus = false) {
    if (!details?.open) return;
    details.open = false;
    if (restoreFocus) details.querySelector<HTMLElement>("summary")?.focus();
  }

  $effect(() => {
    const node = details;
    if (!node) return;

    const onPointerDown = (event: PointerEvent) => {
      if (node.open && !node.contains(event.target as Node)) node.open = false;
    };
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && node.open) {
        close(node.contains(document.activeElement));
      }
    };
    const onScroll = () => close();

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeydown);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeydown);
      window.removeEventListener("scroll", onScroll);
    };
  });

  // The dropdown belongs to one page at a time.
  $effect(() => {
    page.url.pathname;
    close();
  });
</script>

<div class="page-toc-bar" data-pagefind-ignore>
  <details bind:this={details}>
    <summary>
      <span class="page-toc-toggle">
        <svg class="page-toc-caret" viewBox="0 0 16 16" aria-hidden="true"
          ><path d="m6 3.5 4.5 4.5L6 12.5" /></svg
        >
        本页内容
      </span>
      <span class="page-toc-current">{label}</span>
    </summary>
    <div class="page-toc-dropdown">
      <ul>
        {#each headings as heading}
          <li
            class:active={active === heading.id}
            data-depth={heading.depth}
            style={`--toc-depth:${heading.depth - 2}`}
          >
            <a
              href={`#${heading.id}`}
              aria-current={active === heading.id ? "true" : undefined}
              onclick={() => {
                onselect?.(heading.id);
                close();
              }}>{heading.text}</a
            >
          </li>
        {/each}
      </ul>
      <button
        class="page-toc-top"
        type="button"
        onclick={() => {
          close();
          smoothScrollTo(0);
        }}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V4m-4 3.5 4-4 4 4" /></svg>
        回到顶部
      </button>
    </div>
  </details>
</div>
