<script lang="ts">
  import { resolve } from "$app/paths";
  import { isCurrent } from "#lib/paths.js";
  import type { ResolvedSidebarItem } from "#lib/content/types.js";
  import SidebarBranch from "./SidebarBranch.svelte";

  let { item, depth = 0 }: { item: ResolvedSidebarItem; depth?: number } = $props();
  const active = $derived(item.link ? isCurrent(item.link) : false);
</script>

{#if item.items?.length}
  <details class="sidebar-group" open={!item.collapsed || item.items.some((child) => child.link && isCurrent(child.link))}>
    <summary>{item.text}</summary>
    <div class="sidebar-children">
      {#each item.items as child}
        <SidebarBranch item={child} depth={depth + 1} />
      {/each}
    </div>
  </details>
{:else if item.link}
  <a class:active class="sidebar-link" style={`--depth:${depth}`} href={resolve(item.link)} aria-current={active ? "page" : undefined}>{item.text}</a>
{:else}
  <span class="sidebar-label">{item.text}</span>
{/if}
