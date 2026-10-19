<script lang="ts">
  import { resolve } from "$app/paths";
  import { page } from "$app/state";

  const isNotFound = $derived(page.status === 404);
  const heading = $derived(isNotFound ? "这一页还没有内容" : "页面出错了");
  const detail = $derived(
    isNotFound
      ? "链接可能已经改变，或者讲义还没写到这里。"
      : (page.error?.message ?? "刷新页面或回到首页再试一次。"),
  );
</script>

<svelte:head>
  <title>{page.status} · 实时计算系统与计算机体系结构</title>
</svelte:head>

<section class="error-page">
  <div class="error-figure" aria-hidden="true">
    <svg viewBox="0 0 260 96">
      <path class="error-line" d="M6 70h58" />
      <path class="error-dash" d="M64 70h52" />
      <path class="error-line" d="M116 70h58" />
      <path class="error-dash" d="M174 70h80" />
      <circle class="error-node" cx="64" cy="70" r="4" />
      <circle class="error-node" cx="116" cy="70" r="4" />
      <circle class="error-node error-node-lost" cx="174" cy="70" r="5.5" />
      <path class="error-line" d="M6 30v40M254 30v40" />
    </svg>
  </div>
  <p class="error-code">ERROR {page.status}</p>
  <h1>{heading}</h1>
  <p class="error-detail">{detail}</p>
  <div class="error-actions">
    <a class="primary-action" href={resolve("/")}>返回首页 <span aria-hidden="true">→</span></a>
    <button type="button" onclick={() => window.dispatchEvent(new Event("open-search"))}>
      搜索讲义
    </button>
  </div>
</section>
