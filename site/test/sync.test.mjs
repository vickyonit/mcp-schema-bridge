import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BASE, GITHUB, buildPages, extractTitle, rewriteLinks } from "../scripts/lib/sync.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

describe("extractTitle", () => {
  it("takes the first H1 as the title and removes it from the body", () => {
    expect(extractTitle("# Rule ids\n\nBody\n\n# Later\n")).toEqual({ title: "Rule ids", body: "\nBody\n\n# Later\n" });
  });
  it("ignores a # comment inside a code fence", () => {
    expect(extractTitle("```bash\n# not a title\n```\n# Real\n").title).toBe("Real");
  });
  it("throws when there is no H1", () => {
    expect(() => extractTitle("no heading")).toThrow(/H1/);
  });
});

describe("rewriteLinks", () => {
  const rw = (md, from) => rewriteLinks(md, from, REPO);
  it("maps links between published docs to site routes, keeping the fragment", () => {
    expect(rw("[x](rules.md#t7)", "docs/how-to.md")).toBe(`[x](${BASE}/rules/#t7)`);
    expect(rw("[x](docs/how-to.md#2-mcp)", "README.md")).toBe(`[x](${BASE}/how-to/#2-mcp)`);
    expect(rw("[x](../how-to.md)", "docs/adr/0001-why-this-exists.md")).toBe(`[x](${BASE}/how-to/)`);
  });
  it("sends files that are not on the site to GitHub", () => {
    expect(rw("[x](../examples/client-builder/agent.py)", "docs/how-to.md")).toBe(`[x](${GITHUB}/blob/main/examples/client-builder/agent.py)`);
    expect(rw("[x](docs/adr/0001-why-this-exists.md)", "README.md")).toBe(`[x](${GITHUB}/blob/main/docs/adr/0001-why-this-exists.md)`);
    expect(rw("[x](docs/PLAN.md)", "CHANGELOG.md")).toBe(`[x](${GITHUB}/blob/main/docs/PLAN.md)`);
  });
  it("sends directories to GitHub tree", () => {
    expect(rw("[x](../examples/)", "docs/how-to.md")).toBe(`[x](${GITHUB}/tree/main/examples)`);
  });
  it("leaves external links, same-page anchors and code fences alone", () => {
    const md = "[a](https://example.com/x.md) [b](#here)\n```\n[c](rules.md)\n```\n";
    expect(rw(md, "docs/how-to.md")).toBe(md);
  });
  it("throws on a relative link whose target does not exist", () => {
    expect(() => rw("[x](nope/missing.md)", "docs/how-to.md")).toThrow(/missing/);
  });
});

describe("buildPages", () => {
  const pages = buildPages(REPO);
  const byDest = new Map(pages.map((p) => [p.dest, p]));
  it("publishes every requested page", () => {
    for (const d of [
      "index",
      "quickstart",
      "why-mcp-schema-bridge",
      "how-to",
      "guides/server-builders",
      "guides/client-builders",
      "guides/proxy",
      "framework-authors",
      "reference/api",
      "compatibility-matrix",
      "rules",
      "live-verification",
      "changelog",
    ]) {
      expect(byDest.has(d), d).toBe(true);
    }
  });
  it("uses a hand-authored landing page, not the README", () => {
    const index = byDest.get("index").content;
    expect(index).toContain("template: splash");
    expect(index).toContain("hero:");
    expect(index).toContain(`${BASE}/playground/`);
    expect(index).not.toMatch(/img\.shields\.io/);
  });
  it("does not publish maintainer-only material such as ADRs", () => {
    expect(pages.filter((p) => p.dest.startsWith("adr"))).toEqual([]);
  });
  it("gives every page a title and frontmatter", () => {
    for (const p of pages) expect(p.content, p.dest).toMatch(/^---\ntitle: ./);
  });
  it("builds the matrix page from the generator, not from a copy", () => {
    const direct = execFileSync("python3", [resolve(REPO, "scripts/gen_matrix.py"), "--print"], { encoding: "utf8" }).trim();
    expect(byDest.get("compatibility-matrix").content).toContain(direct);
  });
  it("embeds no absolute local paths", () => {
    for (const p of pages) expect(p.content, p.dest).not.toContain(REPO);
  });
  it("only links to routes that exist", () => {
    const routes = new Set(pages.map((p) => (p.dest === "index" ? "" : p.dest) + (p.dest === "index" ? "" : "/")));
    for (const p of pages) {
      for (const [, route] of p.content.matchAll(new RegExp(`\\]\\(${BASE}/([^)#]*)`, "g"))) {
        expect(routes.has(route) || route === "playground/" || existsSync(resolve(REPO, "site/public", route)), `${p.dest} -> ${route}`).toBe(true);
      }
    }
  });
});
