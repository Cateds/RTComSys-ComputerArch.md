<script lang="ts">
  import { base } from "$app/paths";
  import siteConfig from "../../site.config";
</script>

<svelte:head>
  <title>{siteConfig.title}</title>
  <meta name="description" content={siteConfig.description} />
</svelte:head>

<main class="home-page" id="main-content">
  <section class="hero">
    <p class="hero-kicker">RTComSys · Computer Architecture</p>
    <h1>{siteConfig.titleEn}</h1>
    <p class="hero-chinese">{siteConfig.title}</p>
    <p class="hero-tagline">{siteConfig.description}</p>
    <div class="hero-actions">
      <a class="primary-action" href={`${base}/lectures/lec1/`}>开始阅读 <span aria-hidden="true">→</span></a>
      <a href={siteConfig.repository} target="_blank" rel="noreferrer">GitHub</a>
      <a href={siteConfig.authorUrl} target="_blank" rel="noreferrer">作者主页</a>
    </div>
    <div class="hero-index" aria-hidden="true">
      <span>RT</span>
      <svg viewBox="0 0 420 170"><path d="M8 129C67 129 70 36 129 36s62 93 121 93 63-93 122-93" /><path d="M8 143h404" /></svg>
      <small>response / deadline / architecture</small>
    </div>
  </section>

  <section class="home-notes">
    <div>
      <p class="section-label">For readers</p>
      <h2>关于这份讲义</h2>
      <p>如果有帮助，欢迎在 GitHub 上为本项目点个 Star。当前正文使用完整课程笔记语料验证数学公式、图片、表格与长文阅读体验。</p>
    </div>
    <div>
      <p class="section-label">For machines</p>
      <h2>给 LLM / NotebookLM 使用</h2>
      <p><a href={`${base}/llms.txt`}>llms.txt</a> 是用于发现和索引本站内容的轻量入口；<a href={`${base}/llms-full.txt`}>llms-full.txt</a> 包含按阅读顺序拼接的讲义全文。</p>
    </div>
    <div>
      <p class="section-label">License</p>
      <h2>开放许可</h2>
      <p>本作品采用 <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> 许可证发布。</p>
    </div>
  </section>
</main>
