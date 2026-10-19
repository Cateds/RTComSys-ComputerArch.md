<script lang="ts">
  import type { ResolvedSidebarItem } from "#lib/content/types.js";
  import SidebarBranch from "./SidebarBranch.svelte";

  let { items, mobile = false }: { items: ResolvedSidebarItem[]; mobile?: boolean } = $props();
</script>

<nav class:mobile class="course-sidebar" aria-label="课程目录">
  <p class="sidebar-eyebrow">Course Notes</p>
  <p class="sidebar-title">课程目录</p>
  <div class="sidebar-tree">
    {#each items as item}
      <SidebarBranch {item} />
    {/each}
  </div>
</nav>
