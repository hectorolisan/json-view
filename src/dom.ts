import { isContainer, type Json } from "./json";

export function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`Missing #${id}`);
  return found;
}

export function create<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/** Works on http pages too, where there is no `navigator.clipboard`. */
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = create("textarea", "fixed opacity-0");
    area.value = text;
    document.body.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    if (!copied) throw new Error("Nothing was copied");
  }
}

export function download(text: string, name: string) {
  const link = create("a", "");
  link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  link.download = name;
  link.click();
  // the browser reads it after the click
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Short text of a value and the class with the color of its type. */
export function summarize(value: Json, limit: number): [text: string, color: string] {
  if (Array.isArray(value)) return [`[ ${plural(value.length, "elemento", "elementos")} ]`, "text-muted-foreground"];
  if (isContainer(value)) {
    return [`{ ${plural(Object.keys(value).length, "clave", "claves")} }`, "text-muted-foreground"];
  }
  const text = JSON.stringify(value);
  const color =
    typeof value === "string"
      ? "text-string"
      : value === null || typeof value === "boolean"
        ? "text-literal"
        : "text-number";
  return [text.length > limit ? `${text.slice(0, limit)}…` : text, color];
}
