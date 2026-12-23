// Renders every fenced code block in the docs as LoomiUI's own <loomi-code-block>.
//
// Runs on the HTML tree after Markdown is parsed, so it covers .md and .mdx pages alike,
// including the component pages generated from each package's README. The fence's
// language becomes `language`; its meta string can carry:
//   title="file.js"        → shown as the file name in the header
//   {2,4-6}                → lines to highlight
//   showLineNumbers=false  → no line numbers for this block

// The text of a node and everything inside it.
const toString = (node) => node.value ?? (node.children ?? []).map(toString).join("");

// Calls fn for every element in the tree.
function visit(node, fn) {
  if (node.type === "element") fn(node);
  for (const child of node.children ?? []) visit(child, fn);
}

export function rehypeCodeBlocks() {
  return (tree) => {
    visit(tree, (node) => {
      if (node.tagName !== "pre") return;
      const code = node.children.find((child) => child.type === "element" && child.tagName === "code");
      if (!code) return;

      const classes = code.properties?.className ?? [];
      const language = classes.find((c) => String(c).startsWith("language-"))?.slice("language-".length) ?? "";
      const meta = String(code.data?.meta ?? code.properties?.metastring ?? "");
      const title = meta.match(/title=["']([^"']+)["']/)?.[1];
      const lines = meta.match(/\{([\d,\s-]+)\}/)?.[1].replace(/\s/g, "");

      const attributes = { language };
      if (!/showLineNumbers=false/.test(meta)) attributes["line-numbers"] = "";
      if (title) attributes.filename = title;
      if (lines) attributes["highlight-lines"] = lines;

      // Replaced in place: the new children hold no <pre>, so the walk is unaffected.
      node.tagName = "div";
      node.properties = { className: ["docs-code", "not-content"] };
      node.children = [
        {
          type: "element",
          tagName: "loomi-code-block",
          properties: attributes,
          children: [{ type: "text", value: toString(code).replace(/\n$/, "") }],
        },
      ];
    });
  };
}
