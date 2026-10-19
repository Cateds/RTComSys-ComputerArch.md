<script lang="ts">
  import { base } from "$app/paths";
  import { page } from "$app/state";
  import type { ResolvedSidebarItem } from "$lib/content/types";
  import SidebarBranch from "./SidebarBranch.svelte";

  let { item, depth = 0 }: { item: ResolvedSidebarItem; depth?: number } = $props();
  const active = $derived(item.link ? page.url.pathname === `${base}${item.link}` : false);
</script>

{#if item.items?.length}
  <details class="sidebar-group" open={!item.collapsed || item.items.some((child) => child.link && page.url.pathname === `${base}${child.link}`)}>
    <summary>{item.text}</summary>
    <div class="sidebar-children">
      {#each item.items as child}
        <SidebarBranch item={child} depth={depth + 1} />
      {/each}
    </div>
  </details>
{:else if item.link}
  <a class:active class="sidebar-link" style={`--depth:${depth}`} href={`${base}${item.link}`} aria-current={active ? "page" : undefined}>{item.text}</a>
{:else}
  <span class="sidebar-label">{item.text}</span>
{/if}
