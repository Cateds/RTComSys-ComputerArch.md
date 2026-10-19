<script lang="ts">
  import { base } from "$app/paths";
  import ContentRenderer from "$lib/components/ContentRenderer.svelte";
  import siteConfig from "../../../site.config";

  let { data } = $props();

  const editLink = siteConfig.editLink;
  const editText = (editLink ? editLink.text : undefined) ?? "编辑此页";
  const editUrl = $derived.by(() => {
    if (!editLink || data.document.frontmatter.editLink === false) return undefined;
    const path = data.document.source
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
    return editLink.pattern.replace(":path", path);
  });
</script>

<svelte:head>
  <title>{data.document.title} · {siteConfig.title}</title>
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
        {#if editUrl}
          <a class="edit-link" href={editUrl} target="_blank" rel="noreferrer">
            <svg viewBox="0 0 16 16" aria-hidden="true"
              ><path d="M11.4 1.9l2.7 2.7-8.2 8.2-3.4.7.7-3.4z" /><path d="M10 3.3l2.7 2.7" /></svg
            >
            {editText}
          </a>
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
