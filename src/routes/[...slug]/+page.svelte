<script lang="ts">
  import { resolve } from "$app/paths";
  import ContentRenderer from "#lib/components/ContentRenderer.svelte";
  import SkillInstallCard from "#lib/components/SkillInstallCard.svelte";
  import siteConfig from "../../../site.config";

  let { data } = $props();

  const frontmatterDescription = $derived(
    typeof data.document.frontmatter.description === "string"
      ? data.document.frontmatter.description.trim()
      : "",
  );
  const pageDescription = $derived(
    data.skill ? frontmatterDescription || data.skill.agentDescription : frontmatterDescription,
  );
  const metaDescription = $derived(data.skill ? pageDescription : data.document.description);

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
  {#if metaDescription}
    <meta name="description" content={metaDescription} />
  {/if}
</svelte:head>

{#key data.source}
  <div class="route-page">
    <header class="page-head" class:page-head-skill={Boolean(data.skill)}>
      <h1>{data.document.title}</h1>
      {#if pageDescription}
        <p class="page-lede">{pageDescription}</p>
      {/if}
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
      {#if data.skill}
        <div class="page-skill-card">
          <SkillInstallCard skill={data.skill} />
        </div>
      {/if}
    </header>
    <article class="doc-content has-page-head" data-pagefind-body>
      <ContentRenderer source={data.source} />
    </article>

    <footer class="doc-footer" data-pagefind-ignore>
      <nav class="prev-next" aria-label="前后篇导航">
        {#if data.navigation.previous}
          <a class="previous" href={resolve(data.navigation.previous.route)}><small>上一篇</small><strong>{data.navigation.previous.title}</strong></a>
        {:else}<span></span>{/if}
        {#if data.navigation.next}
          <a class="next" href={resolve(data.navigation.next.route)}><small>下一篇</small><strong>{data.navigation.next.title}</strong></a>
        {/if}
      </nav>
      <div class="comments-slot" data-giscus-slot aria-hidden="true"></div>
    </footer>
  </div>
{/key}

<style>
  .page-head {
    margin: 0 0 34px;
    padding-bottom: 18px;
    border-bottom: 1px dotted var(--border-strong);
  }
  .page-head-skill {
    margin-bottom: 0;
    padding-bottom: 0;
    border-bottom: 0;
  }
  .page-head h1 {
    margin: 0 0 6px;
    padding: 0;
    border: 0;
    font-family: var(--font-serif);
    font-size: clamp(32px, 4vw, 44px);
    font-weight: 600;
    line-height: 1.32;
    letter-spacing: -0.025em;
  }
  .page-lede {
    max-width: 62ch;
    margin: 0;
    color: var(--text-soft);
    font-family: var(--font-serif);
    font-size: 18px;
    font-style: italic;
    font-weight: 400;
    line-height: 1.5;
    letter-spacing: 0.01em;
  }
  .page-head .page-meta {
    margin-top: 14px;
  }
  .page-head-skill .page-lede {
    font-family: var(--font-body);
    font-size: 16px;
    font-style: normal;
    line-height: 1.7;
  }
  .page-skill-card {
    margin-top: 18px;
  }
  @media (max-width: 800px) {
    .page-head h1 {
      font-size: 32px;
    }
    .page-lede {
      font-size: 16px;
    }
    .page-head-skill .page-lede {
      font-size: 15px;
    }
  }
</style>
