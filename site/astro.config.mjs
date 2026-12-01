import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightLinksValidator from "starlight-links-validator";
import { fileURLToPath } from "node:url";

export default defineConfig({
  site: "https://vickyonit.github.io",
  base: "/mcp-schema-bridge",
  trailingSlash: "always",
  vite: {
    resolve: {
      // The playground runs the repository's own TypeScript package, not a published copy.
      alias: {
        "mcp-schema-bridge": fileURLToPath(new URL("../typescript/src/index.ts", import.meta.url)),
        // the core's only Node API is a sha256 fingerprint; the browser gets a tested pure-JS equivalent
        "node:crypto": fileURLToPath(new URL("./src/lib/node-crypto-shim.ts", import.meta.url)),
      },
    },
    server: { fs: { allow: [fileURLToPath(new URL("..", import.meta.url))] } },
  },
  integrations: [
    starlight({
      title: "mcp-schema-bridge",
      description: "Normalize MCP tool schemas for Gemini, OpenAI and Anthropic, with a lossiness report and argument round-trip.",
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/vickyonit/mcp-schema-bridge" }],
      plugins: [starlightLinksValidator({ errorOnRelativeLinks: false })],
      sidebar: [
        { label: "Home", link: "/" },
        { label: "Playground", link: "/playground/" },
        {
          label: "Guides",
          items: [
            { label: "How to use it", link: "/how-to/" },
            { label: "Framework authors", link: "/framework-authors/" },
          ],
        },
        {
          label: "Reference",
          items: [
            { label: "Compatibility matrix", link: "/compatibility-matrix/" },
            { label: "Rule catalog", link: "/rules/" },
            { label: "Live verification", link: "/live-verification/" },
          ],
        },
        { label: "Architecture decisions", items: [{ autogenerate: { directory: "adr" } }] },
        { label: "Changelog", link: "/changelog/" },
      ],
    }),
  ],
});
