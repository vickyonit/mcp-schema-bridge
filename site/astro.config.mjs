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
      components: {
        Footer: "./src/components/FooterWithMermaid.astro",
      },
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/vickyonit/mcp-schema-bridge" }],
      plugins: [starlightLinksValidator({ errorOnRelativeLinks: false, exclude: ["/mcp-schema-bridge/playground/"] })],
      sidebar: [
        {
          label: "Start",
          items: [
            { label: "Home", link: "/" },
            { label: "Quickstart", link: "/quickstart/" },
            { label: "Playground", link: "/playground/" },
          ],
        },
        {
          label: "Concepts",
          items: [
            { label: "Why not write your own?", link: "/why-mcp-schema-bridge/" },
            { label: "Evidence & live verification", link: "/live-verification/" },
          ],
        },
        {
          label: "Guides",
          items: [
            { label: "Overview & target picker", link: "/how-to/" },
            { label: "Check your MCP server (CI)", link: "/guides/server-builders/" },
            { label: "Normalize in your agent loop", link: "/guides/client-builders/" },
            { label: "Fix a server with the proxy", link: "/guides/proxy/" },
            { label: "For framework authors", link: "/framework-authors/" },
          ],
        },
        {
          label: "Reference",
          items: [
            { label: "API & CLI reference", link: "/reference/api/" },
            { label: "Compatibility matrix", link: "/compatibility-matrix/" },
            { label: "Rule catalog", link: "/rules/" },
          ],
        },
        { label: "Changelog", link: "/changelog/" },
      ],
    }),
  ],
});
