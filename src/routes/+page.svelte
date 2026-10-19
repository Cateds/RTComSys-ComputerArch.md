<script lang="ts">
  import { base } from "$app/paths";
  import ContentRenderer from "$lib/components/ContentRenderer.svelte";
  import type { DocumentMeta } from "$lib/content/types";
  import siteConfig from "../../site.config";

  type HeroAction = { theme?: "brand" | "alt"; text?: string; link?: string };
  type HeroImage = { src?: string; alt?: string };
  type Hero = {
    kicker?: string;
    name?: string;
    text?: string;
    tagline?: string;
    image?: HeroImage;
    actions?: HeroAction[];
  };

  let { data } = $props();
  const document = $derived(data.document as DocumentMeta | undefined);

  const frontmatter = $derived((document?.frontmatter ?? {}) as { hero?: Hero });
  const hero = $derived<Hero>(
    frontmatter.hero ?? {
      name: siteConfig.titleEn,
      text: siteConfig.title,
      tagline: siteConfig.description,
      actions: [
        { theme: "brand", text: "开始阅读", link: "/lectures/lec1" },
        { theme: "alt", text: "GitHub", link: siteConfig.repository },
        { theme: "alt", text: "作者主页", link: siteConfig.authorUrl },
      ],
    },
  );
  const actions = $derived(
    (hero.actions ?? []).filter(
      (action): action is Required<Pick<HeroAction, "text" | "link">> & HeroAction =>
        Boolean(action.text && action.link),
    ),
  );

  /** Page-relative links get the deploy base and trailing slash; files and absolute URLs stay put. */
  function resolveLink(link: string) {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(link)) return link;
    const path = link.startsWith("/") ? link : `/${link}`;
    const isFile = /\.[a-z0-9]+$/i.test(path);
    return `${base}${path.endsWith("/") || isFile ? path : `${path}/`}`;
  }

  const isExternal = (link: string) => /^(?:https?:)?\/\//i.test(link);
</script>

<svelte:head>
  <title>{document?.title ?? siteConfig.title}</title>
  <meta
    name="description"
    content={document?.description ?? hero.tagline ?? siteConfig.description}
  />
</svelte:head>

<main class="home-page" id="main-content" data-pagefind-body>
  <section class="hero">
    <p class="hero-kicker">{hero.kicker ?? "RTComSys · Computer Architecture"}</p>
    {#if hero.name}
      <h1>{hero.name}</h1>
    {/if}
    {#if hero.text}
      <p class="hero-chinese">{hero.text}</p>
    {/if}
    {#if hero.tagline}
      <p class="hero-tagline">{hero.tagline}</p>
    {/if}
    {#if actions.length}
      <div class="hero-actions">
        {#each actions as action (action.link)}
          <a
            class:primary-action={action.theme === "brand"}
            href={resolveLink(action.link)}
            target={isExternal(action.link) ? "_blank" : undefined}
            rel={isExternal(action.link) ? "noreferrer" : undefined}
          >
            {action.text}
            {#if action.theme === "brand"}<span aria-hidden="true">→</span>{/if}
          </a>
        {/each}
      </div>
    {/if}
    {#if hero.image?.src}
      <img class="hero-image" src={resolveLink(hero.image.src)} alt={hero.image.alt ?? ""} />
    {:else}
      <div class="hero-index" aria-hidden="true">
        <span>RT</span>
        <svg viewBox="0 0 420 170"
          ><path d="M8 129C67 129 70 36 129 36s62 93 121 93 63-93 122-93" /><path
            d="M8 143h404"
          /></svg
        >
        <small>response / deadline / architecture</small>
      </div>
    {/if}
  </section>

  {#if document}
    <article class="doc-content home-content">
      <ContentRenderer source={document.source} />
    </article>
  {/if}
</main>
