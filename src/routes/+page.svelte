<script lang="ts">
  import { resolve } from "$app/paths";
  import ContentRenderer from "#lib/components/ContentRenderer.svelte";
  import type { DocumentMeta } from "#lib/content/types.js";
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
    return resolve(path.endsWith("/") || isFile ? path : `${path}/`);
  }

  const isExternal = (link: string) => /^(?:https?:)?\/\//i.test(link);

  // Timing chart geometry: a clock rail, one task burst, and the deadline it races.
  const chart = {
    width: 640,
    height: 260,
    low: 58,
    high: 34,
    baseline: 242,
    step: 16,
    start: 120,
    deadline: 470,
    idle: 170,
    run: 140,
    ticks: [80, 160, 240, 320, 400, 480, 560],
  };

  const clockPath = (() => {
    let x = 0;
    let y = chart.low;
    let d = `M0 ${y}`;
    while (x < chart.width) {
      x = Math.min(chart.width, x + chart.step);
      d += ` H${x}`;
      y = y === chart.low ? chart.high : chart.low;
      d += ` V${y}`;
    }
    return d;
  })();

  const taskPath = `M0 ${chart.idle} H${chart.start} V${chart.run} H${chart.deadline} V${chart.idle} H${chart.width}`;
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
    <div class="hero-copy">
      <p class="hero-kicker"><span aria-hidden="true"></span>{hero.kicker ?? "RTComSys · Computer Architecture"}</p>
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
    </div>

    {#if hero.image?.src}
      <img class="hero-image" src={resolveLink(hero.image.src)} alt={hero.image.alt ?? ""} />
    {:else}
      <figure class="hero-scope">
        <svg viewBox={`0 0 ${chart.width} ${chart.height}`} role="img" aria-label="时基示意：时钟沿、任务执行区间与截止时间">
          <path class="scope-clock" d={clockPath} />
          <path class="scope-task" d={taskPath} />
          {#each chart.ticks as tick (tick)}
            <line class="scope-tick" x1={tick} y1={chart.baseline} x2={tick} y2={chart.baseline + 7} />
          {/each}
          <line class="scope-tick" x1="0" y1={chart.baseline} x2={chart.width} y2={chart.baseline} />
          <line
            class="scope-deadline"
            x1={chart.deadline}
            y1="14"
            x2={chart.deadline}
            y2={chart.baseline}
          />
          <rect class="scope-marker" x={chart.deadline - 5} y="6" width="10" height="10" />
          <text class="scope-label" x={chart.deadline + 14} y="16">deadline</text>
          <text class="scope-label" x="2" y={chart.baseline + 16}>0</text>
          <text class="scope-label" x={chart.width} y={chart.baseline + 16} text-anchor="end">t</text>
          <path class="scope-arrow" d={`M${chart.start} 206 H${chart.deadline}`} />
          <path class="scope-arrow" d={`M${chart.start + 8} 201 L${chart.start} 206 L${chart.start + 8} 211`} />
          <path class="scope-arrow" d={`M${chart.deadline - 8} 201 L${chart.deadline} 206 L${chart.deadline - 8} 211`} />
          <text
            class="scope-label"
            x={(chart.start + chart.deadline) / 2}
            y="198"
            text-anchor="middle">t_response</text
          >
          <circle class="scope-dot" cx={chart.start} cy={chart.run} r="4" />
        </svg>
        <figcaption>
          <span class="scope-key" data-tone="clock">CLK</span>
          <span class="scope-key" data-tone="task">TASK</span>
          <span class="scope-key" data-tone="deadline">DEADLINE</span>
          <span class="scope-note">t_response &lt; deadline</span>
        </figcaption>
      </figure>
    {/if}
  </section>

  {#if document}
    <article class="doc-content home-content">
      <ContentRenderer source={document.source} />
    </article>
  {/if}
</main>
