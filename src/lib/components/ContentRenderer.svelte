<script lang="ts">
  import { loadContent } from "#lib/content/modules.js";

  let { source }: { source: string } = $props();
  const loadModule = () => loadContent(source);
  const module = await loadModule();
  const Content = module.default;
</script>

<Content />
