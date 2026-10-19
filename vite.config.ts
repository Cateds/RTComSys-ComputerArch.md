import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { mdsvex } from "mdsvex";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import { directivePreprocess } from "./src/lib/markdown/directive-preprocess";
import { markdownPlugins } from "./src/lib/markdown/config";
import { syncAssets } from "./scripts/optimize-images";

const productionBase = "/RTComSys-ComputerArch.md";
const isPagesBuild = process.env.DEPLOY_TARGET === "github-pages";

/**
 * Serve `content/**\/*.assets` from `static/` (gitignored) and convert the
 * raster images to webp. Both `vite dev` and `vite build` run this before
 * anything is served or rendered, so the remark plugin always sees a manifest
 * that matches the files on disk.
 */
function optimizeImages(): Plugin {
  return {
    name: "rtcomsys:optimize-images",
    async buildStart() {
      await syncAssets();
    },
  };
}

/**
 * The content manifest reads `content/**` through `globSync`, so Vite never
 * links those files to the SSR module graph: without this plugin the sidebar
 * and table of contents keep the snapshot from server start, and new lectures
 * only show up after a restart. Pictures need the same treatment, since the
 * webp copy under `static/` is produced by `syncAssets()`.
 */
function watchContent(): Plugin {
  return {
    name: "rtcomsys:watch-content",
    apply: "serve",
    configureServer(server) {
      const marker = `${path.sep}src${path.sep}lib${path.sep}content${path.sep}`;
      const contentDir = `${path.resolve("content")}${path.sep}`;
      let syncTimer: ReturnType<typeof setTimeout> | undefined;
      /**
       * Editing a lecture can change both the picture set and the outline, so
       * every event invalidates the content modules, then one debounced pass
       * copies the assets, converts new pictures and reloads the page once.
       */
      const onContentChange = (file: string) => {
        if (!file.startsWith(contentDir)) return;
        const markdown = /\.(?:md|svx)$/.test(file);
        let invalidated = 0;
        for (const environment of Object.values(server.environments)) {
          for (const module of environment.moduleGraph.idToModuleMap.values()) {
            if (!module.id?.includes(marker)) continue;
            environment.moduleGraph.invalidateModule(module);
            invalidated += 1;
          }
        }
        if (markdown) {
          server.config.logger.info(
            `content changed: ${path.relative(process.cwd(), file)} (invalidated ${invalidated} modules)`,
          );
        }
        clearTimeout(syncTimer);
        syncTimer = setTimeout(() => {
          syncAssets()
            .then(() => {
              server.ws.send({ type: "full-reload" });
            })
            .catch((error: unknown) => {
              server.config.logger.error(
                `[images] 同步失败：${error instanceof Error ? error.message : error}`,
              );
            });
        }, 120);
      };
      for (const event of ["change", "add", "unlink"] as const) {
        server.watcher.on(event, onContentChange);
      }
    },
  };
}

export default defineConfig({
  plugins: [
    sveltekit({
      extensions: [".svelte", ".svx", ".md"],
      preprocess: [
        directivePreprocess,
        mdsvex({
          extensions: [".svx", ".md"],
          ...markdownPlugins,
        } as any),
      ],
      compilerOptions: {
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
        experimental: { async: true },
      },
      adapter: adapter({ fallback: "404.html" }),
      paths: {
        base: isPagesBuild ? productionBase : "",
      },
      prerender: {
        handleHttpError: "fail",
      },
    }),
    watchContent(),
    optimizeImages(),
  ],
  server: {
    fs: {
      allow: ["."],
    },
  },
});
