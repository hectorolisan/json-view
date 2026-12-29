import { createChartView } from "./chart-view";
import { convert } from "./convert";
import credits from "./credits.html?raw";
import { copy, create, download, element } from "./dom";
import { describeError, type Json, parseJson } from "./json";
import layout from "./layout.html?raw";
import { initTheme } from "./theme";
import { createRoot, expand, findNode, lineageOf, type Node, parsePath, pathOf, search } from "./tree";
import { createTreeView } from "./tree-view";

const PANELS = ["tree", "chart", "editor"] as const;
type Panel = (typeof PANELS)[number];

interface Options {
  text?: string | undefined;
  /** File name for downloads, without extension. */
  name?: string;
  /** Called with each valid text. */
  onChange?: (text: string) => void;
}

const format = (value: Json) => JSON.stringify(value, null, 2);
/** Strings are copied without quotes. */
const toText = (value: Json) => (typeof value === "string" ? value : format(value));

const on = (id: string, action: () => unknown) => element(id, HTMLButtonElement).addEventListener("click", action);

export function initViewer({ text = "", name = "", onChange }: Options) {
  document.body.innerHTML = layout + credits;
  void initTheme();

  const status = element("status", HTMLElement);
  const editor = element("text", HTMLTextAreaElement);
  const path = element("path", HTMLInputElement);
  const crumbs = element("crumbs", HTMLElement);
  const query = element("query", HTMLInputElement);
  const count = element("count", HTMLElement);
  const menu = element("menu", HTMLElement);
  const file = element("file", HTMLInputElement);

  let root = createRoot(null);
  let selected = root;
  let matches: Node[] = [];
  let match = -1;
  /** Text of the tree on screen. */
  let shown: string | null = null;
  let fileName = name || "data";

  const say = (message: string) => (status.textContent = message);

  const tree = createTreeView(element("rows", HTMLElement), onSelect);
  const chart = createChartView(element("canvas", HTMLElement), onSelect);
  /** The one on screen: the other is updated when it is shown. */
  let view = tree;

  function onSelect(node: Node) {
    selected = node;
    path.value = pathOf(node);
    const buttons = lineageOf(node).map((step) => {
      const button = create("button", "crumb", String(step.key ?? "$"));
      button.type = "button";
      button.addEventListener("click", () => select(step));
      return button;
    });
    buttons.at(-1)!.ariaCurrent = "true";
    crumbs.replaceChildren(...buttons);
    crumbs.scrollLeft = crumbs.scrollWidth;
  }

  function select(node: Node) {
    onSelect(node);
    view.select(node);
  }

  /** Reads the editor into the other views. Gives `false` if it is not JSON. */
  function load() {
    if (editor.value === shown) return true;
    try {
      root = createRoot(parseJson(editor.value));
    } catch (error) {
      say(editor.value.trim() ? describeError(error) : "Escribe o importa un JSON primero");
      return false;
    }
    shown = editor.value;
    tree.show(root, expand(root, 200));
    chart.show(root, expand(root, 30));
    onSelect(root);
    find();
    say("JSON válido");
    onChange?.(shown);
    return true;
  }

  function setPanel(panel: Panel) {
    if (panel !== "editor" && !load()) panel = "editor";
    for (const id of PANELS) {
      element(id, HTMLElement).hidden = id !== panel;
      element(`${id}-tab`, HTMLButtonElement).ariaPressed = String(id === panel);
    }
    element("navigation", HTMLElement).hidden = panel === "editor";
    element("search", HTMLElement).hidden = panel === "editor";
    if (panel === "editor") {
      editor.focus();
      return;
    }
    view = panel === "tree" ? tree : chart;
    view.select(selected);
  }

  function find() {
    matches = search(root, query.value);
    match = -1;
    tree.mark(matches);
    chart.mark(matches);
    count.textContent = query.value ? String(matches.length) : "";
  }

  function goToMatch(step: number) {
    if (!matches.length) return;
    // the first step backwards goes to the last one
    match = match < 0 && step < 0 ? matches.length - 1 : (match + step + matches.length) % matches.length;
    count.textContent = `${match + 1}/${matches.length}`;
    select(matches[match]!);
  }

  /** Writes the editor again with the same data. */
  function rewrite(write: (value: Json) => string) {
    try {
      editor.value = write(parseJson(editor.value));
      editor.setSelectionRange(0, 0);
      load();
    } catch (error) {
      say(describeError(error));
    }
  }

  async function copyText(content: string, message: string) {
    try {
      await copy(content);
      say(message);
    } catch {
      say("No se pudo copiar. Inténtalo de nuevo.");
    }
  }

  for (const panel of PANELS) on(`${panel}-tab`, () => setPanel(panel));

  let timer = 0;
  query.addEventListener("input", () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      find();
      if (matches.length) goToMatch(1);
    }, 200);
  });
  query.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    goToMatch(event.shiftKey ? -1 : 1);
  });
  on("previous", () => goToMatch(-1));
  on("next", () => goToMatch(1));
  // the search of the browser only sees the rows on screen
  document.addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() !== "f" || !(event.ctrlKey || event.metaKey) || query.closest("[hidden]")) return;
    event.preventDefault();
    query.select();
  });

  element("navigation", HTMLFormElement).addEventListener("submit", (event) => {
    event.preventDefault();
    const keys = parsePath(path.value);
    const node = keys && findNode(root, keys);
    if (node) select(node);
    say(node ? "" : "No hay nada en esa ruta");
  });
  on("expand", () => {
    // thousands of boxes are slow, and too small to read
    view.show(root, expand(root, view === chart ? 500 : Infinity));
    view.select(selected);
  });
  on("collapse", () => {
    view.show(root, new Set());
    select(root);
  });

  const copyValue = () => copyText(toText(selected.value), "Valor copiado");
  const copyPath = () => copyText(pathOf(selected), "Ruta copiada");
  on("copy-value", copyValue);
  on("copy-path", copyPath);
  on("menu-value", copyValue);
  on("menu-path", copyPath);
  on("menu-download", () => {
    const key = selected.key === null ? fileName : String(selected.key);
    download(format(selected.value), `${key}.json`);
  });
  menu.addEventListener("click", () => menu.hidePopover());
  menu.addEventListener("keydown", (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const items = [...menu.querySelectorAll("button")];
    items.at((items.findIndex((item) => item === document.activeElement) + step) % items.length)?.focus();
  });
  const openMenu = (event: MouseEvent) => {
    event.preventDefault();
    const node = view.nodeAt(event.target);
    if (node) select(node);
    const id = view === tree ? "rows" : "canvas";
    const box = element(id, HTMLElement).querySelector("[data-selected]")?.getBoundingClientRect();
    menu.showPopover();
    // from the keyboard there is no pointer: next to the selected node
    const isPointer = node !== null && event.button === 2;
    const x = isPointer ? event.clientX : (box?.left ?? 0) + 24;
    const y = isPointer ? event.clientY : (box?.bottom ?? 0);
    menu.style.left = `${Math.min(x, innerWidth - menu.offsetWidth - 8)}px`;
    menu.style.top = `${Math.min(y, innerHeight - menu.offsetHeight - 8)}px`;
    menu.querySelector("button")?.focus();
  };
  element("rows", HTMLElement).addEventListener("contextmenu", openMenu);
  element("canvas", HTMLElement).addEventListener("contextmenu", openMenu);

  // only the service worker can open it from a page
  on("settings", () => chrome.runtime.sendMessage({ type: "options" }));

  on("zoom-in", () => chart.zoom(1.25));
  on("zoom-out", () => chart.zoom(0.8));
  on("fit", () => chart.fit());

  let typing = 0;
  editor.addEventListener("input", () => {
    clearTimeout(typing);
    typing = window.setTimeout(load, 300);
  });
  on("format", () => rewrite(format));
  on("minify", () => rewrite((value) => JSON.stringify(value)));
  on("copy", () => copyText(editor.value, "JSON copiado"));
  on("download", () => {
    if (load()) download(editor.value, `${fileName}.json`);
  });
  on("import", () => file.click());
  file.addEventListener("change", async () => {
    const [chosen] = file.files ?? [];
    if (!chosen) return;
    try {
      editor.value = convert(await chosen.text(), chosen.name);
      fileName = chosen.name.replace(/\.\w+$/, "");
      setPanel("tree");
    } catch (error) {
      say(`${chosen.name}: ${error instanceof Error ? error.message : "no se pudo leer"}`);
    }
    // the same file can be chosen again
    file.value = "";
  });

  editor.value = text;
  if (text) rewrite(format);
  setPanel(text ? "tree" : "editor");
}
