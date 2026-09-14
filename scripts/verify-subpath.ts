import { globSync, readFileSync } from "node:fs";
import path from "node:path";

const output = path.resolve("build");
const base = "/RTComSys-ComputerArch.md/";
const textFiles = globSync("**/*.{html,css,js,json,xml,txt}", { cwd: output });
const leaked: string[] = [];
const rootPath = /(?:href|src)=["']\/(?!RTComSys-ComputerArch\.md\/|\/|https?:)/g;

for (const file of textFiles) {
  const source = readFileSync(path.join(output, file), "utf8");
  if (rootPath.test(source)) leaked.push(file);
  rootPath.lastIndex = 0;
}

if (leaked.length) {
  throw new Error(`Root-relative URLs leaked outside ${base}:\n${leaked.join("\n")}`);
}

console.log(`Verified ${textFiles.length} generated files under ${base}`);
