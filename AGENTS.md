# AGENTS.md

This file provides guidance to coding agents when working with code in this repository.

## Project

**JSON View** is a Manifest V3 extension for Chrome and Edge: it formats JSON and shows it as a tree or as a chart, with
an editor that imports YAML and XML. Vite + TypeScript + Tailwind CSS 4, no framework; `yaml` is the only runtime
dependency. All visible content is in Spanish.

## Commands

pnpm is the package manager (`pnpm-lock.yaml` is committed; npm/bun also work).

- `pnpm dev` — serves the editor as a normal page at localhost:5173 (there is no `chrome` API: no theme or settings)
- `pnpm build` — type-check + unpacked extension in `./dist` (load it from `chrome://extensions`)
- `pnpm lint` — Oxlint
- `pnpm format` / `pnpm format:check` — Prettier
- `pnpm test` — Vitest, node environment by default; DOM tests opt into jsdom with `// @vitest-environment jsdom`

CI: `.github/workflows/ci.yml` runs lint, format check, tests and build on PRs and `main`. Actions are pinned to a SHA.
No Dependabot: dependencies are updated by hand. `pnpm-workspace.yaml` sets `minimumReleaseAge: 1440` (no package
published less than a day ago).

Release: bump `version` in `public/manifest.json` (its only home, `package.json` has none), then push the tag
`v<version>`. `.github/workflows/release.yml` checks that both match and publishes the zip.

## Architecture

The same viewer (`viewer.ts`) runs in two places: in `index.html`, the editor, and inside a tab with JSON, where
`background.ts` injects it. The injection is `readJson` (is there JSON?), `readJson` again in the world of the page (the
`json` variable of the console), `page.css` and `page.js`.

- **`page.js` and `page.css` are built apart** (`vite build --mode page`): injected scripts cannot use imports, and the
  fonts go inside the stylesheet because there are no `web_accessible_resources`. Keep it that way: they would let any
  website know that the extension is installed.
- **`readJson` is injected as text**: it cannot use anything outside its own body.
- **Automatic mode**: `background.ts` registers `detect.js` only with the setting and the optional host permission.
  `detect.js` sends the content type and the service worker decides with `shouldFormat`. An update of the extension
  removes registered scripts, so `onInstalled` registers it again.
- **Settings** open in the popup of the icon: `background.ts` sets it only while it opens, or the icon would stop showing the
  JSON. They are never drawn in the page, which could read them. Popups are 600px high at most, and the permission prompt
  can close them: `permissions.onAdded` finishes turning the automatic mode on.
- **Text is the source of truth**: everything (page, file, editor) becomes text in the `<textarea>`, and `load()` parses
  it for the views. YAML and XML are converted to JSON text first.
- **Numbers**: `parseJson` keeps the original text of the ones that would change, with `JSON.rawJSON`. They are objects:
  use `isContainer` to tell them from real ones, never `typeof`.
- **Nodes** (`tree.ts`) are shared by both views and made on demand by `childrenOf`. Each view has its own `Set` of open
  nodes. Walk them without recursion where the depth is up to the document.
- **`View`** (`view.ts`): only the one on screen is updated; the other catches up when it is shown.
- **Tree**: rows have a fixed height (`ROW` is the same as `h-6`) and only the visible ones exist. This is why `Ctrl+F`
  opens our search.
- **Chart**: `layout()` is pure and places the boxes; at most `PAGE` children of each node are drawn.
- **Page data is untrusted**: render it with `textContent`, never as markup or as a URL.
- **Messages**: `background.ts` only accepts its own extension.
- **Permissions**: `src/manifest.test.ts` enforces the list.
- **CSP**: `public/manifest.json` only allows the extension's own files. No inline scripts or styles, no `data:` URLs
  (hence `assetsInlineLimit: 0`) and no network.
- **Tests** mock `chrome`, and jsdom has no layout or popovers. Check changes to the injection, the menu and the chart by
  hand in a browser, also on a page with a strict CSP (`raw.githubusercontent.com`).
- **Body font**: Chrome injects its own unlayered `body` font on extension pages, so ours is set outside `@layer`.
- **Icons**: PNG only, black rounded square with a white border like the other extensions. Chrome does not accept SVG or
  WebP. The header has the same drawing as inline SVG.
- **Design tokens**: same system as `web-font-color`, in `src/style.css`, with `light-dark()`. `data-theme` on `<html>`
  forces one of them. Use the tokens, not hardcoded colors.

## Conventions

- Conventional Commits, in English, lowercase, no body.
- Features go in a `feat/<slug>` branch with a pull request; everything else goes straight to `main`.
- Code, comments and docs in English.
