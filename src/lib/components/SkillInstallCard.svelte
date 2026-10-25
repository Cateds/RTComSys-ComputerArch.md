<script lang="ts">
  import { asset } from "$app/paths";
  import type { AssetPath } from "$app/types";
  import type { SkillInfo } from "#lib/skills/types.js";

  let { skill }: { skill: SkillInfo } = $props();

  let copied = $state<"github" | "zip" | null>(null);
  let failed = $state(false);

  const fileSummary = $derived(`${skill.files.length} 个文件 · ${formatBytes(skill.totalSize)}`);
  const updated = $derived(formatDate(skill.updated));

  function formatBytes(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function formatDate(value?: string) {
    if (!value) return undefined;
    return new Date(value).toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  }

  async function copy(value: string, key: "github" | "zip") {
    try {
      await navigator.clipboard.writeText(value);
      copied = key;
      failed = false;
    } catch {
      copied = null;
      failed = true;
    }
    window.setTimeout(() => {
      copied = null;
      failed = false;
    }, 1800);
  }

  function label(key: "github" | "zip") {
    if (copied === key) return "已复制";
    if (failed) return "复制失败";
    return "复制";
  }
</script>

<section class="skill-card" data-pagefind-ignore aria-label={`${skill.displayName} 安装`}>
  <div class="skill-card-body">
    <div class="skill-card-head">
      <span class="skill-kicker">Agent skill</span>
      <span class="skill-meta">
        {fileSummary}{#if updated} · 更新于 {updated}{/if}
      </span>
    </div>

    <div class="skill-command">
      <span class="skill-command-label">从 GitHub 安装</span>
      <div class="skill-command-line">
        <code>{skill.installCommand}</code>
        <button
          type="button"
          onclick={() => copy(skill.installCommand, "github")}
          aria-label="复制 GitHub 安装命令">{label("github")}</button
        >
      </div>
    </div>

    <div class="skill-command">
      <span class="skill-command-label">或直接安装压缩包</span>
      <div class="skill-command-line">
        <code>{skill.zipInstallCommand}</code>
        <button
          type="button"
          onclick={() => copy(skill.zipInstallCommand, "zip")}
          aria-label="复制压缩包安装命令">{label("zip")}</button
        >
      </div>
    </div>

    <div class="skill-actions">
      <a
        class="skill-download"
        href={asset(skill.zipHref as AssetPath)}
        download={`${skill.name}.zip`}>下载 {skill.name}.zip</a
      >
      <a class="skill-source" href={skill.sourceUrl} target="_blank" rel="noreferrer">查看 SKILL.md</a>
      <a class="skill-source" href={skill.treeUrl} target="_blank" rel="noreferrer">源文件</a>
    </div>

    <details class="skill-details">
      <summary>文件清单与 Agent 描述</summary>
      <div class="skill-files">
        {#each skill.files as file}
          <div class="skill-file">
            <code>{file.path}</code>
            <span>{formatBytes(file.size)}</span>
          </div>
        {/each}
      </div>
      <p class="skill-agent">{skill.agentDescription}</p>
    </details>

    <p class="skill-note">本站只提供安装包，不执行脚本；脚本由 agent 在本地运行。</p>
    <span class="visually-hidden" aria-live="polite">{copied ? "已复制" : failed ? "复制失败" : ""}</span>
  </div>
</section>

<style>
  .skill-card {
    margin: 0 0 40px;
    border: 1px solid var(--border);
    border-top: 2px solid var(--brand);
    border-radius: var(--r-sm);
    background: var(--surface);
  }
  .skill-card-body {
    padding: 16px 20px 18px;
  }
  .skill-card-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 8px 14px;
    margin-bottom: 12px;
  }
  .skill-kicker {
    color: var(--brand);
    font: 600 10px/1.4 var(--font-mono);
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .skill-meta {
    margin-left: auto;
    color: var(--text-faint);
    font: 500 10px/1.5 var(--font-mono);
    letter-spacing: 0.04em;
  }
  .skill-command + .skill-command {
    margin-top: 8px;
  }
  .skill-command-label {
    display: block;
    margin-bottom: 5px;
    color: var(--text-faint);
    font: 600 9.5px/1.4 var(--font-mono);
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .skill-command-line {
    display: flex;
    align-items: stretch;
    min-width: 0;
    border: 1px solid var(--border);
    background: var(--code-bg);
  }
  .skill-command-line code {
    flex: 1;
    min-width: 0;
    overflow-x: auto;
    padding: 8px 10px;
    color: var(--text);
    font: 12px/1.5 var(--font-mono);
    white-space: nowrap;
  }
  .skill-command-line button {
    flex: none;
    padding: 0 10px;
    border: 0;
    border-left: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-soft);
    cursor: pointer;
    font: 500 10px/1 var(--font-mono);
    letter-spacing: 0.06em;
  }
  .skill-command-line button:hover {
    background: var(--brand-soft);
    color: var(--brand-deep);
  }
  .skill-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 12px;
  }
  .skill-download {
    padding: 7px 12px;
    border: 1px solid var(--text);
    border-radius: var(--r-xs);
    background: var(--text);
    color: var(--canvas);
    font-size: 11.5px;
    font-weight: 600;
  }
  .skill-download:hover {
    border-color: var(--brand-deep);
    background: var(--brand-deep);
    color: var(--canvas);
  }
  .skill-source {
    padding: 7px 10px;
    border: 1px solid var(--border);
    border-radius: var(--r-xs);
    color: var(--text-soft);
    font-size: 11.5px;
    font-weight: 600;
  }
  .skill-source:hover {
    border-color: var(--brand);
    color: var(--brand-deep);
  }
  .skill-details {
    margin-top: 14px;
    padding-top: 11px;
    border-top: 1px dotted var(--border);
  }
  .skill-details summary {
    cursor: pointer;
    color: var(--brand-deep);
    font: 600 10.5px/1.5 var(--font-mono);
    letter-spacing: 0.04em;
  }
  .skill-files {
    display: grid;
    gap: 2px;
    margin-top: 8px;
  }
  .skill-file {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 3px 0;
    border-bottom: 1px dotted var(--divider);
    color: var(--text-soft);
    font: 11px/1.5 var(--font-mono);
  }
  .skill-file code {
    overflow-wrap: anywhere;
  }
  .skill-file span {
    flex: none;
    color: var(--text-faint);
  }
  .skill-agent {
    margin: 10px 0 0;
    color: var(--text-soft);
    font-size: 12px;
    line-height: 1.6;
  }
  .skill-note {
    margin: 12px 0 0;
    color: var(--text-faint);
    font-size: 11px;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
  @media (max-width: 800px) {
    .skill-card-body {
      padding: 14px 15px 16px;
    }
    .skill-meta {
      margin-left: 0;
    }
    .skill-command-line {
      flex-wrap: wrap;
    }
    .skill-command-line code {
      width: 100%;
      white-space: nowrap;
    }
    .skill-command-line button {
      width: 100%;
      padding: 6px;
      border-top: 1px solid var(--border);
      border-left: 0;
    }
  }
</style>
