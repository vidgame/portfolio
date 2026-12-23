import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { render } from "./src/site/render.ts";

/** Writes the page into index.html (French) and en/index.html (English). */
const page = (): Plugin => ({
  name: "page",
  transformIndexHtml: {
    order: "pre",
    handler(html, { path }) {
      const { head, body } = render(path.startsWith("/en/") ? "en" : "fr");
      return html.replace("<!--head-->", () => head).replace("<!--body-->", () => body);
    },
  },
});

export default defineConfig({
  base: "./",
  plugins: [page()],
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    rolldownOptions: { input: { fr: resolve(import.meta.dirname, "index.html"), en: resolve(import.meta.dirname, "en/index.html") } },
  },
});
