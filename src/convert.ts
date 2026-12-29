import { parseAllDocuments } from "yaml";
import type { Json } from "./json";

const position = (line: unknown, column: unknown) => new Error(`Error en la línea ${line}, columna ${column}`);

/** A file with several documents gives an array. */
function fromYaml(text: string): string {
  // big integers keep every digit
  const documents = parseAllDocuments(text, { intAsBigInt: true });
  if (!Array.isArray(documents) || !documents.length) throw new Error("El archivo está vacío");
  const values = documents.map((document) => {
    const [error] = document.errors;
    if (error) throw error.linePos ? position(error.linePos[0].line, error.linePos[0].col) : error;
    return document.toJS() as unknown;
  });
  return JSON.stringify(
    values.length === 1 ? values[0] : values,
    (_key, value: unknown) => (typeof value === "bigint" ? JSON.rawJSON(String(value)) : value),
    2,
  );
}

/** Attributes become `@name`, repeated tags an array, and text next to them `#text`. */
function fromElement(node: Element): Json {
  const entries = new Map<string, Json>();
  for (const { name, value } of node.attributes) entries.set(`@${name}`, value);
  const groups = Map.groupBy(node.children, ({ tagName }) => tagName);
  for (const [name, items] of groups) {
    const values = items.map(fromElement);
    entries.set(name, values.length === 1 ? values[0]! : values);
  }
  const text = [...node.childNodes]
    .filter(({ nodeType }) => nodeType === Node.TEXT_NODE || nodeType === Node.CDATA_SECTION_NODE)
    .map(({ textContent }) => textContent)
    .join("")
    .trim();
  if (!entries.size) return text;
  if (text) entries.set("#text", text);
  return Object.fromEntries(entries);
}

function fromXml(text: string): string {
  const { documentElement: root } = new DOMParser().parseFromString(text, "application/xml");
  const error = root.closest("parsererror") ?? root.querySelector("parsererror");
  if (error) {
    const [, line, column] = /line (\d+) at column (\d+)/.exec(error.textContent) ?? [];
    throw line ? position(line, column) : new Error("El XML no es válido");
  }
  return JSON.stringify({ [root.tagName]: fromElement(root) }, null, 2);
}

/** Text of a file as JSON, by its extension. JSON is returned as it is. */
export function convert(text: string, name: string): string {
  if (/\.ya?ml$/i.test(name)) return fromYaml(text);
  if (/\.xml$/i.test(name)) return fromXml(text);
  return text;
}
