// Builds the Starlight pages from the repository's own docs, so nothing is copied into git.
// The generated pages land in src/content/docs/ (gitignored) on every `pnpm sync`.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { posix, resolve } from "node:path";

export const BASE = "/mcp-schema-bridge";
export const GITHUB = "https://github.com/vickyonit/mcp-schema-bridge";

// repo-relative source file -> published route (without BASE)
const SOURCES = new Map([
  ["README.md", "index"],
  ["docs/how-to.md", "how-to"],
  ["docs/rules.md", "rules"],
  ["docs/framework-authors.md", "framework-authors"],
  ["docs/live-verification.md", "live-verification"],
  ["CHANGELOG.md", "changelog"],
]);
const ADR_DIR = "docs/adr";

// README sections that became their own page
const README_ANCHORS = new Map([["compatibility-matrix", "compatibility-matrix"]]);

const DESCRIPTIONS = {
  index: "Normalize MCP tool schemas for Gemini, OpenAI and Anthropic, report every change, and map the model's arguments back.",
  "how-to": "Recipes for MCP server builders, client and agent builders, and MCP users.",
  "compatibility-matrix": "Which JSON Schema keywords each target enforces, accepts, strips or rejects. Generated from the provider rules.",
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
export function rewriteLinks(md, from, repoRoot, sources = allSources(repoRoot)) {
  let fence = false;
  return md
    .split("\n")
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) fence = !fence;
      if (fence) return line;
      return line.replace(/\]\(([^)\s]+)\)/g, (whole, href) => {
        if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return whole;
        if (href.startsWith("#")) {
          const dest = from === "README.md" ? README_ANCHORS.get(href.slice(1)) : undefined;
          return dest ? `](${route(dest)})` : whole;
        }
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

function allSources(repoRoot) {
  const all = new Map(SOURCES);
  for (const f of readdirSync(resolve(repoRoot, ADR_DIR)).filter((f) => f.endsWith(".md")).sort()) {
    all.set(`${ADR_DIR}/${f}`, `adr/${f.slice(0, -3)}`);
  }
  all.set("compatibility-matrix", "compatibility-matrix"); // generated, no source file
  return all;
}

/** The README from the intro up to (not including) the Quickstart, without badges. */
export function home(readme) {
  const end = readme.indexOf("\n## Quickstart");
  if (end < 0) throw new Error("README has no Quickstart heading to end the home page at");
  return readme
    .slice(0, end)
    .split("\n")
    .filter((l) => !/^\s*!?\[!?\[|^\s*!\[/.test(l))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

const frontmatter = (title, description) =>
  `---\ntitle: ${JSON.stringify(title)}\n${description ? `description: ${JSON.stringify(description)}\n` : ""}---\n`;

export function matrixBlock(repoRoot) {
  return execFileSync("python3", [resolve(repoRoot, "scripts/gen_matrix.py"), "--print"], { encoding: "utf8" }).trim();
}

/** All pages: [{dest, content}]. `dest` is the path under src/content/docs without extension. */
export function buildPages(repoRoot) {
  const sources = allSources(repoRoot);
  const pages = [];
  for (const [src, dest] of sources) {
    if (dest === "compatibility-matrix") continue;
    let md = readFileSync(resolve(repoRoot, src), "utf8");
    if (src === "README.md") md = home(md);
    const { title, body } = extractTitle(md);
    pages.push({
      dest,
      content: frontmatter(src === "README.md" ? "mcp-schema-bridge" : title, DESCRIPTIONS[dest]) + rewriteLinks(body, src, repoRoot, sources),
    });
  }
  const intro = [
    "",
    "What each target does with each JSON Schema keyword, and the rule that rewrites it. The table below is produced by",
    `[\`scripts/gen_matrix.py\`](${GITHUB}/blob/main/scripts/gen_matrix.py) from the provider rules in`,
    `[\`rules/\`](${GITHUB}/tree/main/rules), the same generator that keeps the README current. Every rule is backed by a`,
    `recorded API response, a live probe or a documentation citation; see [live verification](${route("live-verification")}).`,
    "",
    "",
  ].join("\n");
  pages.push({ dest: "compatibility-matrix", content: frontmatter("Compatibility matrix", DESCRIPTIONS["compatibility-matrix"]) + intro + matrixBlock(repoRoot) + "\n" });
  return pages;
}
