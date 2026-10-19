const directivePattern = /^:::\s*(note|tip|important|warning|caution|danger)\s*$/i;

export const directivePreprocess = {
  name: "course-directives",
  markup({ content, filename }: { content: string; filename?: string }) {
    if (!filename || !/\.(?:md|svx)$/.test(filename)) return;
    const lines = content.split("\n");
    const output: string[] = [];

    for (let index = 0; index < lines.length; index += 1) {
      const match = lines[index].match(directivePattern);
      if (!match) {
        output.push(lines[index]);
        continue;
      }

      const body: string[] = [];
      index += 1;
      while (index < lines.length && lines[index].trim() !== ":::") {
        body.push(lines[index]);
        index += 1;
      }
      output.push(`> [!${match[1].toUpperCase()}]`, ...body.map((line) => `> ${line}`));
    }

    return { code: output.join("\n") };
  },
};
