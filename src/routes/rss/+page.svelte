<script lang="ts">
  import { resolve } from "$app/paths";
  import siteConfig from "../../../site.config";

  let copied = $state(false);
  const feedPath = resolve("/rss.xml");
  const feedUrl = `${siteConfig.productionOrigin}${siteConfig.productionBase.replace(/\/$/, "")}/rss.xml`;

  async function copyFeed() {
    try {
      await navigator.clipboard.writeText(feedUrl);
      copied = true;
      window.setTimeout(() => (copied = false), 1800);
    } catch {
      copied = false;
    }
  }
</script>

<svelte:head>
  <title>RSS 订阅 · {siteConfig.title}</title>
  <meta name="description" content="用 RSS 阅读器订阅本站讲义、Tutorial、往年卷和 Agent Skills 的更新。" />
</svelte:head>

<article class="doc-content rss-page" data-pagefind-body>
  <h1>RSS 订阅</h1>
  <p class="rss-lede">
    RSS 是给阅读器用的订阅格式。把下面的地址添加到 Feedly、Inoreader、NetNewsWire
    等阅读器即可。
  </p>

  <div class="rss-feed">
    <code>{feedUrl}</code>
    <button type="button" onclick={copyFeed}>{copied ? "已复制" : "复制地址"}</button>
  </div>

  <p class="rss-note">
    <a href={feedPath} target="_blank" rel="noreferrer">查看原始 XML</a>。有些浏览器会把它交给阅读器或直接下载，这是正常行为。
  </p>

  <h2>包含什么</h2>
  <p>按网站目录顺序（课程讲义 → Tutorial → 往年卷 → Agent Skills）列出全部页面；首页不进入 feed。正文随 feed 全文提供，公式渲染成 SVG 图片，方便不支持 MathJax 的阅读器显示。</p>
</article>

<style>
  .rss-lede {
    max-width: 62ch;
    color: var(--text-soft);
  }
  .rss-feed {
    display: flex;
    align-items: stretch;
    gap: 0;
    margin: 26px 0 14px;
    border: 1px solid var(--border);
    border-radius: var(--r-sm);
    background: var(--code-bg);
  }
  .rss-feed code {
    flex: 1;
    min-width: 0;
    overflow-x: auto;
    padding: 12px 14px;
    color: var(--text);
    font: 13px/1.5 var(--font-mono);
    white-space: nowrap;
  }
  .rss-feed button {
    flex: none;
    padding: 0 16px;
    border: 0;
    border-left: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-soft);
    cursor: pointer;
    font: 500 11px/1 var(--font-mono);
    letter-spacing: 0.04em;
  }
  .rss-feed button:hover {
    background: var(--brand-soft);
    color: var(--brand-deep);
  }
  .rss-note {
    color: var(--text-faint);
    font-size: 13px;
  }
  @media (max-width: 800px) {
    .rss-feed {
      flex-wrap: wrap;
    }
    .rss-feed code {
      width: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
    }
    .rss-feed button {
      width: 100%;
      padding: 9px;
      border-top: 1px solid var(--border);
      border-left: 0;
    }
  }
</style>
