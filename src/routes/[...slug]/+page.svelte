<script lang="ts">
  import { base } from "$app/paths";
  import ContentRenderer from "$lib/components/ContentRenderer.svelte";

  let { data } = $props();
</script>

<svelte:head>
  <title>{data.document.title} · 实时计算系统与计算机体系结构</title>
  {#if data.document.description}
    <meta name="description" content={data.document.description} />
  {/if}
</svelte:head>

{#key data.source}
  <div class="route-page">
    <article class="doc-content" data-pagefind-body>
    <ContentRenderer source={data.source} />
    </article>

    <footer class="doc-footer" data-pagefind-ignore>
      <div class="page-meta">
        <span>{data.document.wordCount.toLocaleString()} 字</span>
        <span>约 {data.document.readTime} 分钟</span>
        {#if data.document.lastUpdated}
          <span>更新于 {new Date(data.document.lastUpdated).toLocaleDateString("zh-CN")}</span>
        {/if}
      </div>
      <nav class="prev-next" aria-label="前后篇导航">
        {#if data.navigation.previous}
          <a class="previous" href={`${base}${data.navigation.previous.route}`}><small>上一篇</small><strong>{data.navigation.previous.title}</strong></a>
        {:else}<span></span>{/if}
        {#if data.navigation.next}
          <a class="next" href={`${base}${data.navigation.next.route}`}><small>下一篇</small><strong>{data.navigation.next.title}</strong></a>
        {/if}
      </nav>
      <div class="comments-slot" data-giscus-slot aria-hidden="true"></div>
    </footer>
  </div>
{/key}
