import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { mdsvex } from "mdsvex";
import { cpSync, globSync, mkdirSync } from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import { directivePreprocess } from "./src/lib/markdown/directive-preprocess";
import { markdownPlugins } from "./src/lib/markdown/config";

const productionBase = "/RTComSys-ComputerArch.md";
const isPagesBuild = process.env.DEPLOY_TARGET === "github-pages";
for (const directory of globSync("content/**/*.assets")) {
  const destination = path.join("static", path.relative("content", directory));
  mkdirSync(path.dirname(destination), { recursive: true });
  cpSync(directory, destination, { recursive: true });
}

/**
 * The content manifest reads `content/**` through `globSync`, so Vite never
 * links those files to the SSR module graph: without this plugin the sidebar
 * and table of contents keep the snapshot from server start, and new lectures
 * only show up after a restart.
 */
function watchContent(): Plugin {
  return {
    name: "rtcomsys:watch-content",
    apply: "serve",
    configureServer(server) {
      const marker = `${path.sep}src${path.sep}lib${path.sep}content${path.sep}`;
      const contentDir = `${path.resolve("content")}${path.sep}`;
      const onContentChange = (file: string) => {
        if (!file.startsWith(contentDir) || !/\.(?:md|svx)$/.test(file)) return;
        let invalidated = 0;
        for (const environment of Object.values(server.environments)) {
          for (const module of environment.moduleGraph.idToModuleMap.values()) {
            if (!module.id?.includes(marker)) continue;
            environment.moduleGraph.invalidateModule(module);
            invalidated += 1;
          }
        }
        server.config.logger.info(
          `content changed: ${path.relative(process.cwd(), file)} (invalidated ${invalidated} modules)`,
        );
        server.ws.send({ type: "full-reload" });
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
  ],
  server: {
    fs: {
      allow: ["."],
    },
  },
});
