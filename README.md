# JSON View

Minimal Chrome and Edge extension to format JSON and explore it as a tree or as a chart, with an editor that also imports YAML and XML.

- **Manifest V3** — a service worker, the viewer and a settings popup, nothing leaves the browser.
- **Vite** + **TypeScript** — build, no framework. The chart is plain SVG.
- **[yaml](https://github.com/eemeli/yaml)** — YAML parser, the only runtime dependency.
- **Tailwind CSS 4** — design tokens, light/dark mode following the system or chosen by hand.
- **Fontsource** — self-hosted fonts.
- **Vitest** — unit tests; **Oxlint** + **Prettier** — linting and formatting.
- **pnpm** — package manager.

![cover](./public/cover.webp)

## Usage

Click the icon. If the tab has JSON, it is formatted right there (reload to get the original back). If not, the editor opens in a new tab.

- **Árbol** — collapsible tree. It only draws the rows on screen, so files of several MB stay fast.
- **Diagrama** — chart of connected nodes: drag to move, wheel to zoom, click to open or close. Long lists go in steps of 50.
- **Editor** — write, format, minify, copy, download or import `.json`, `.yaml` and `.xml` files.
- **Search** — keys and values. `Enter` goes to the next result, `Shift+Enter` to the previous one.
- **Paths** — breadcrumbs of the selected node, and a field to jump to a path such as `$.users[0].name`.
- **Right click** — copy the value or the path of a node, or download it as JSON.
- **Console** — the original JSON of the page is in the `json` variable of DevTools. In the editor, it is the last valid one.

Big numbers keep every digit (`12345678901234567890`), and decimals stay as they were written (`1.0`). In the console they are normal JavaScript numbers.

> [!NOTE]
> Keys that are whole numbers are shown first and in order, as JavaScript does. Pages with a strict CSP show the fonts of the system, and sandboxed ones, such as `raw.githubusercontent.com`, have no `json` variable. To open local files, enable **Allow access to file URLs** in the details of the extension.

### Automatic mode

Off by default. **Ajustes → Formatear automáticamente** opens the viewer on every JSON response, without clicking. You choose which `Content-Type` values are formatted and which sites are ignored.

### Permissions

| Permission             | Why                                                                              |
| :--------------------- | :------------------------------------------------------------------------------- |
| `activeTab`            | Read the tab where you click the icon, and only that one                         |
| `scripting`            | Show the viewer in the page                                                      |
| `storage`              | Remember the theme and the settings                                              |
| Access to all websites | Optional: only asked for by the automatic mode, and removed when you turn it off |

## Installation

1. Download `json-view-vX.Y.Z.zip` from the [latest release](https://github.com/hectorolisan/json-view/releases/latest) and unzip it.
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder.

## Project Structure

```
/
├── .github/workflows/
│   ├── ci.yml              # Lint, format, test and build
│   └── release.yml         # Zip + GitHub release on v* tags
├── public/
│   ├── cover.webp
│   ├── icons/              # Extension icons (PNG only)
│   └── manifest.json       # Extension manifest, holds the version
├── src/                    # Most modules have their *.test.ts next to them
│   ├── background.ts       # Click on the icon and automatic mode
│   ├── chart-view.ts       # Chart: layout, SVG, zoom and drag
│   ├── convert.ts          # YAML and XML → JSON
│   ├── credits.html        # Footer of every page
│   ├── detect.ts           # Script of the automatic mode
│   ├── dom.ts              # Elements, copy and download
│   ├── fonts.ts            # Self-hosted fonts
│   ├── json.ts             # Parse without losing digits, and errors in Spanish
│   ├── layout.html         # Markup of the viewer
│   ├── main.ts             # Entry of the editor page
│   ├── options.html        # Markup of the settings
│   ├── options.ts          # Settings popup
│   ├── options-main.ts     # Entry of the settings popup
│   ├── page.ts             # Entry of the viewer injected in a tab
│   ├── read.ts             # Find the JSON of a page
│   ├── settings.ts         # Settings and which responses to format
│   ├── style.css           # Tailwind + design tokens
│   ├── theme.ts            # Light, dark or system
│   ├── tree.ts             # Nodes, paths and search
│   ├── tree-view.ts        # Tree, only with the rows on screen
│   ├── view.ts             # What the tree and the chart share
│   └── viewer.ts           # Joins the views, the search and the editor
├── index.html              # Editor page
├── options.html            # Settings popup
├── AGENTS.md
├── LICENSE
├── package.json
└── vite.config.ts
```

## Available Scripts

| Command             | Action                                                    |
| :------------------ | :-------------------------------------------------------- |
| `pnpm install`      | Install all dependencies                                  |
| `pnpm dev`          | Serve the editor as a page at `localhost:5173`            |
| `pnpm build`        | Type-check and build the unpacked extension into `./dist` |
| `pnpm lint`         | Run Oxlint                                                |
| `pnpm format`       | Format with Prettier                                      |
| `pnpm format:check` | Check formatting                                          |
| `pnpm test`         | Run Vitest                                                |

> You can also use `npm` or `bun` if you prefer.

---

Developed by Héctor Olivares Sánchez.
Inspired by [JSON Viewer Pro](https://chromewebstore.google.com/detail/json-viewer-pro/eifflpmocdbdmepbjaopkkhbfmdgijcc).
