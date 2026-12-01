// Builds the Starlight pages from the repository's own docs, so nothing is copied into git.
// The generated pages land in src/content/docs/ (gitignored) on every `pnpm sync`.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { posix, resolve } from "node:path";

export const BASE = "/mcp-schema-bridge";
export const GITHUB = "https://github.com/vickyonit/mcp-schema-bridge";

// repo-relative source file -> published route (without BASE)
const SOURCES = new Map([
  ["docs/quickstart.md", "quickstart"],
  ["docs/why-mcp-schema-bridge.md", "why-mcp-schema-bridge"],
  ["docs/how-to.md", "how-to"],
  ["docs/guides/server-builders.md", "guides/server-builders"],
  ["docs/guides/client-builders.md", "guides/client-builders"],
  ["docs/guides/proxy.md", "guides/proxy"],
  ["docs/framework-authors.md", "framework-authors"],
  ["docs/reference/api.md", "reference/api"],
  ["docs/rules.md", "rules"],
  ["docs/live-verification.md", "live-verification"],
  ["CHANGELOG.md", "changelog"],
]);

const DESCRIPTIONS = {
  quickstart: "Normalize your first MCP toolset and round-trip model arguments in under 5 minutes.",
  "why-mcp-schema-bridge": "The 7 hidden traps of homegrown JSON Schema normalizers for Gemini, OpenAI, and Claude.",
  "how-to": "Pick the right guide and target for your MCP role.",
  "guides/server-builders": "Gate your MCP server schemas across Gemini, OpenAI, and Claude in CI.",
  "guides/client-builders": "Normalize tools/list and denormalize_args in your Python or TypeScript agent loop.",
  "guides/proxy": "Fix an MCP server that breaks your client without changing either side.",
  "compatibility-matrix": "Which JSON Schema keywords each target enforces, accepts, strips or rejects. Generated from the provider rules.",
  "reference/api": "Python, TypeScript, and CLI reference for mcp-schema-bridge.",
  rules: "Every rule id the report can emit, what it means and how to fix it in your server.",
  "framework-authors": "Recommendations for frameworks that embed the bridge.",
  "live-verification": "How provider behaviour is verified against the live APIs.",
  changelog: "Release notes.",
};

export const route = (dest) => (dest === "index" ? `${BASE}/` : `${BASE}/${dest}/`);

/** Split off the first H1 (outside code fences). */
export function extractTitle(md) {
  const lines = md.split("\n");
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) fence = !fence;
    const m = !fence && /^# (.+?)\s*$/.exec(lines[i]);
    if (m) return { title: m[1], body: [...lines.slice(0, i), ...lines.slice(i + 1)].join("\n") };
  }
  throw new Error("document has no H1 to use as the page title");
}

/** Point relative links at site routes, or at GitHub for files the site does not publish. */
export function rewriteLinks(md, from, repoRoot, sources = allSources()) {
  let fence = false;
  return md
    .split("\n")
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) fence = !fence;
      if (fence) return line;
      return line.replace(/\]\(([^)\s]+)\)/g, (whole, href) => {
        if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return whole;
        if (href.startsWith("#") || href.startsWith(`${BASE}/`)) return whole;
        const [path, frag] = href.split("#");
        const target = posix.normalize(posix.join(posix.dirname(from), path)).replace(/\/$/, "");
        const hash = frag ? `#${frag}` : "";
        const dest = sources.get(target);
        if (dest) return `](${route(dest)}${hash})`;
        const abs = resolve(repoRoot, target);
        if (!existsSync(abs)) throw new Error(`${from} links to missing ${href}`);
        return `](${GITHUB}/${statSync(abs).isDirectory() ? "tree" : "blob"}/main/${target}${hash})`;
      });
    })
    .join("\n");
}

function allSources() {
  const all = new Map(SOURCES);
  all.set("compatibility-matrix", "compatibility-matrix"); // generated, no source file
  return all;
}

const frontmatter = (title, description) =>
  `---\ntitle: ${JSON.stringify(title)}\n${description ? `description: ${JSON.stringify(description)}\n` : ""}---\n`;

export function matrixBlock(repoRoot) {
  return execFileSync("python3", [resolve(repoRoot, "scripts/gen_matrix.py"), "--print"], { encoding: "utf8" }).trim();
}

/** Convert ```mermaid code fences into <pre class="mermaid"> blocks so Mermaid renders them instead of Expressive Code. */
export function convertMermaidBlocks(md) {
  return md.replace(/```mermaid\r?\n([\s\S]*?)```/g, (_, body) => {
    const escaped = body.trimEnd().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return `<pre class="mermaid">\n${escaped}\n</pre>`;
  });
}

/** All pages: [{dest, content}]. `dest` is the path under src/content/docs without extension. */
export function buildPages(repoRoot) {
  const sources = allSources();
  const pages = [];
  for (const [src, dest] of sources) {
    if (dest === "compatibility-matrix") continue;
    let md = readFileSync(resolve(repoRoot, src), "utf8");
    const { title, body } = extractTitle(md);
    pages.push({
      dest,
      content: frontmatter(title, DESCRIPTIONS[dest]) + convertMermaidBlocks(rewriteLinks(body, src, repoRoot, sources)),
    });
  }
  // The landing page is the one hand-authored page; it links to the docs rather than repeating them.
  pages.push({ dest: "index", content: readFileSync(resolve(repoRoot, "site/landing/index.mdx"), "utf8") });
  const intro = [
    "",
    "What each target does with each JSON Schema keyword, and the rule that rewrites it. The table below is produced by",
    `[\`scripts/gen_matrix.py\`](${GITHUB}/blob/main/scripts/gen_matrix.py) from the provider rules in`,
    `[\`rules/\`](${GITHUB}/tree/main/rules), the same generator that keeps the README current. Every rule is backed by a`,
    `recorded API response, a live probe or a documentation citation; see [evidence & live verification](${route("live-verification")}).`,
    "",
    "**How to read this table:** `✅` means the target enforces the constraint; `🔁` means `mcp-schema-bridge` rewrites it to an enforced equivalent (like `const` → `enum`); `⚠️` and `❌` mean the constraint is stripped and restated as a description hint (`lossy`).",
    "",
    "",
  ].join("\n");
  pages.push({ dest: "compatibility-matrix", content: frontmatter("Compatibility matrix", DESCRIPTIONS["compatibility-matrix"]) + intro + matrixBlock(repoRoot) + "\n" });
  return pages;
}
