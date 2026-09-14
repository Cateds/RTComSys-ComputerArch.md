<script lang="ts">
  import { page } from "$app/state";
  import type { Heading } from "$lib/content/types";

  let { headings }: { headings: Heading[] } = $props();
  let active = $state("");

  const visible = $derived(headings.filter((heading) => heading.depth >= 2 && heading.depth <= 4));

  $effect(() => {
    page.url.pathname;
    const ids = visible.map((heading) => heading.id);
    if (!ids.length) return;

    let observer: IntersectionObserver | undefined;
    const timeout = window.setTimeout(() => {
      const elements = ids.map((id) => document.getElementById(id)).filter((element): element is HTMLElement => Boolean(element));
      const nextObserver = new IntersectionObserver(
        (entries) => {
          const current = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
          if (current?.target.id) active = current.target.id;
        },
        { rootMargin: "-82px 0px -72%", threshold: [0, 1] }
      );
      observer = nextObserver;
      elements.forEach((element) => nextObserver.observe(element));
    }, 0);

    return () => {
      window.clearTimeout(timeout);
      observer?.disconnect();
    };
  });
</script>

{#if visible.length}
  <nav class="page-toc" aria-label="本页目录">
    <p>本页目录</p>
    <ul>
      {#each visible as heading}
        <li class:active={active === heading.id} style={`--toc-depth:${heading.depth - 2}`}>
          <a href={`#${heading.id}`}>{heading.text}</a>
        </li>
      {/each}
    </ul>
  </nav>

  <details class="mobile-toc">
    <summary>本页目录</summary>
    <ul>
      {#each visible as heading}
        <li style={`--toc-depth:${heading.depth - 2}`}><a href={`#${heading.id}`}>{heading.text}</a></li>
      {/each}
    </ul>
  </details>
{/if}
