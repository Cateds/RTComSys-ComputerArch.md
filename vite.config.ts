import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { mdsvex } from "mdsvex";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import { directivePreprocess } from "./src/lib/markdown/directive-preprocess.ts";
import { markdownPlugins } from "./src/lib/markdown/config.ts";
import { moduleScriptPreprocess } from "./src/lib/markdown/module-script.ts";
import { syncAssets } from "./scripts/optimize-images.ts";
import { packSkills } from "./scripts/pack-skills.ts";
import { syncMathImages } from "./src/lib/content/math-images.ts";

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
      await Promise.all([syncAssets(), syncMathImages()]);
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
          Promise.all([syncAssets(), syncMathImages()])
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

/**
 * `skills/<name>/` is the source of truth; the zip under `static/skills/` is
 * regenerated whenever a skill changes. The skills manifest is invalidated too,
 * so the install card picks up new files without restarting the dev server.
 */
function packageSkills(): Plugin {
  return {
    name: "rtcomsys:package-skills",
    buildStart() {
      packSkills();
    },
  };
}

function watchSkills(): Plugin {
  return {
    name: "rtcomsys:watch-skills",
    apply: "serve",
    configureServer(server) {
      const marker = `${path.sep}src${path.sep}lib${path.sep}skills${path.sep}`;
      const skillsDir = `${path.resolve("skills")}${path.sep}`;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const onSkillChange = (file: string) => {
        if (!file.startsWith(skillsDir)) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          try {
            packSkills();
            for (const environment of Object.values(server.environments)) {
              for (const module of environment.moduleGraph.idToModuleMap.values()) {
                if (module.id?.includes(marker)) {
                  environment.moduleGraph.invalidateModule(module);
                }
              }
            }
            server.ws.send({ type: "full-reload" });
          } catch (error) {
            server.config.logger.error(
              `[skills] 打包失败：${error instanceof Error ? error.message : error}`,
            );
          }
        }, 120);
      };
      for (const event of ["change", "add", "unlink"] as const) {
        server.watcher.on(event, onSkillChange);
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
        moduleScriptPreprocess,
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
    watchSkills(),
    packageSkills(),
    optimizeImages(),
  ],
  server: {
    fs: {
      allow: ["."],
    },
  },
});
