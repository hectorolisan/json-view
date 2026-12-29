import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) =>
  mode === "page"
    ? {
        // injected scripts cannot use imports or load the extension's files: one script and one stylesheet, fonts inside
        build: {
          emptyOutDir: false,
          // those of the bundled packages have to go with them
          license: { fileName: "licenses.md" },
          copyPublicDir: false,
          assetsInlineLimit: Infinity,
          // otherwise the script adds a <style>, which the CSP of the page may block
          cssCodeSplit: false,
          rolldownOptions: {
            input: "src/page.ts",
            output: { format: "iife", entryFileNames: "page.js", assetFileNames: "page[extname]" },
          },
        },
        plugins: [tailwindcss()],
      }
    : {
        base: "./",
        build: {
          // inlined data: URLs would be blocked by the manifest CSP
          assetsInlineLimit: 0,
          rolldownOptions: {
            input: { editor: "index.html", background: "src/background.ts" },
            // the manifest needs a fixed name for the service worker
            output: { entryFileNames: ({ name }) => (name === "background" ? "[name].js" : "assets/[name]-[hash].js") },
          },
        },
        plugins: [tailwindcss()],
      },
);
