import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { mdsvex } from "mdsvex";
import { cpSync, globSync, mkdirSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import { directivePreprocess } from "./src/lib/markdown/directive-preprocess";
import { markdownPlugins } from "./src/lib/markdown/config";

const productionBase = "/RTComSys-ComputerArch.md";
const isPagesBuild = process.env.DEPLOY_TARGET === "github-pages";
for (const directory of globSync("content/**/*.assets")) {
  const destination = path.join("static", path.relative("content", directory));
  mkdirSync(path.dirname(destination), { recursive: true });
  cpSync(directory, destination, { recursive: true });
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
  ],
  server: {
    fs: {
      allow: ["."],
    },
  },
});
