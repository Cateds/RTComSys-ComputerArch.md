import type { Root } from "mdast";
import type { Plugin } from "unified";

const labels: Record<string, string> = {
  note: "Note",
  tip: "Tip",
  important: "Important",
  warning: "Warning",
  caution: "Caution",
  danger: "Danger",
};

function walk(node: any, visitor: (node: any) => void) {
  visitor(node);
  if (Array.isArray(node.children)) node.children.forEach((child: any) => walk(child, visitor));
}

export const remarkAlerts: Plugin<[], Root> = () => (tree) => {
  walk(tree, (node) => {
    if (node.type !== "blockquote") return;
    const paragraph = node.children?.[0];
    const marker = paragraph?.children?.[0];
    if (marker?.type !== "linkReference" || !marker.identifier?.startsWith("!")) return;
    const type = marker.identifier.slice(1).toLowerCase();
    if (!(type in labels)) return;

    const following = paragraph.children[1];
    if (following?.type === "text") following.value = following.value.replace(/^\n/, "");
    paragraph.children.splice(
      0,
      1,
      {
        type: "strong",
        data: { hProperties: { className: ["markdown-alert-title"] } },
        children: [{ type: "text", value: labels[type] }],
      },
      { type: "break" },
    );
    node.data = {
      hName: "blockquote",
      hProperties: {
        className: ["markdown-alert", `markdown-alert-${type}`],
        "data-alert": type,
      },
    };
  });
};

export const remarkExplicitHeadingIds: Plugin<[], Root> = () => (tree) => {
  walk(tree, (node) => {
    if (node.type !== "heading") return;
    const last = node.children?.at(-1);
    if (!last || last.type !== "text") return;
    const match = last.value.match(/\s*\{#([\p{L}][\p{L}\p{N}_:.-]*)\}\s*$/u);
    if (!match) return;

    last.value = last.value.slice(0, match.index).trimEnd();
    node.data ??= {};
    node.data.hProperties = { ...node.data.hProperties, id: match[1] };
  });
};
