// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { initViewer } from "./viewer";

const TEXT = '{"users":[{"name":"Ana"},{"name":"Luis"}],"total":2}';
const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const rows = () => [...document.querySelectorAll('[role="treeitem"]')];
const selected = () => document.querySelector('[aria-selected="true"]')?.textContent;
const press = (key: string) =>
  get("rows").dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("chrome", { storage: { local: { get: vi.fn().mockResolvedValue({}), set: vi.fn() } } });
});

it("starts in the tree with the JSON of the page", () => {
  initViewer({ text: TEXT });
  expect(get("tree").hidden).toBe(false);
  expect(get("editor").hidden).toBe(true);
  expect(rows()).toHaveLength(7);
  expect(get<HTMLTextAreaElement>("text").value).toContain('\n  "users"');
});

it("starts in the editor without JSON, and does not leave it until there is one", () => {
  const onChange = vi.fn();
  initViewer({ onChange });
  get("tree-tab").click();
  expect(get("editor").hidden).toBe(false);
  expect(get("status").textContent).toBe("Escribe o importa un JSON primero");
  get<HTMLTextAreaElement>("text").value = "[1]";
  get("tree-tab").click();
  expect(get("tree").hidden).toBe(false);
  expect(onChange).toHaveBeenCalledExactlyOnceWith("[1]");
});

it("shows page data as text, never as markup", () => {
  initViewer({ text: '{"<img src=x>":"<script>alert(1)</script>"}' });
  expect(document.querySelector("#rows img, #rows script, #crumbs img")).toBeNull();
  expect(get("rows").textContent).toContain("<script>");
});

it("opens and closes nodes with the keyboard", () => {
  initViewer({ text: TEXT });
  press("ArrowDown");
  expect(selected()).toContain("users");
  press("ArrowLeft");
  expect(rows()).toHaveLength(3);
  press("ArrowRight");
  press("End");
  expect(selected()).toContain("total");
});

it("goes to a path and shows its breadcrumbs", () => {
  initViewer({ text: TEXT });
  get("collapse").click();
  get<HTMLInputElement>("path").value = "users[1].name";
  get<HTMLFormElement>("navigation").requestSubmit();
  expect(selected()).toContain("Luis");
  expect([...get("crumbs").children].map(({ textContent }) => textContent)).toEqual(["$", "users", "1", "name"]);
  get<HTMLInputElement>("path").value = "users[5]";
  get<HTMLFormElement>("navigation").requestSubmit();
  expect(get("status").textContent).toBe("No hay nada en esa ruta");
});

it("goes through the matches in both directions", () => {
  initViewer({ text: TEXT });
  const query = get<HTMLInputElement>("query");
  query.value = "name";
  query.dispatchEvent(new Event("input"));
  vi.runAllTimers();
  expect(get("count").textContent).toBe("1/2");
  get("previous").click();
  expect(get("count").textContent).toBe("2/2");
  expect(selected()).toContain("Luis");
});

it("minifies and formats, and leaves invalid text alone", () => {
  initViewer({ text: TEXT });
  const text = get<HTMLTextAreaElement>("text");
  get("minify").click();
  expect(text.value).toBe(TEXT);
  text.value = "[1,";
  get("format").click();
  expect(text.value).toBe("[1,");
  expect(get("status").textContent).toBe("El JSON está incompleto");
});

it("draws the chart with the node selected in the tree", () => {
  initViewer({ text: TEXT });
  press("ArrowDown");
  get("chart-tab").click();
  expect(get("chart").hidden).toBe(false);
  expect(document.querySelector("#canvas [data-selected]")?.textContent).toContain("users");
  const first = document.querySelector('#canvas [aria-label^="0 "]')!;
  first.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(document.querySelector("#canvas [data-selected]")?.getAttribute("aria-expanded")).toBe("false");
  get("tree-tab").click();
  expect(selected()).toContain("0:");
});
