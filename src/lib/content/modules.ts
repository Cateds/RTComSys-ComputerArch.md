type ContentModule = {
  default: any;
  metadata?: Record<string, unknown>;
};

const modules = import.meta.glob<ContentModule>("/content/**/*.{md,svx}");

export async function loadContent(source: string) {
  const loader = modules[`/content/${source}`];
  if (!loader) throw new Error(`No compiled content module for ${source}`);
  return loader();
}
