// Regenerates src/content/docs/ from the repository's docs. Run by `pnpm dev` and `pnpm build`.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildPages } from "./lib/sync.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../..");
const out = resolve(here, "../src/content/docs");

rmSync(out, { recursive: true, force: true });
for (const { dest, content } of buildPages(repoRoot)) {
  const file = resolve(out, `${dest}${dest === "index" ? ".mdx" : ".md"}`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}
