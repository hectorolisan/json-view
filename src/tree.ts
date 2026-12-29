import { isContainer, type Json } from "./json";

export type Key = string | number;

export interface Node {
  key: Key | null;
  value: Json;
  parent: Node | null;
  depth: number;
  /** Position among its siblings. */
  index: number;
  /** Made on demand by `childrenOf`. */
  children?: Node[];
}

export const createRoot = (value: Json): Node => ({ key: null, value, parent: null, depth: 0, index: 0 });

export function childrenOf(node: Node): Node[] {
  if (node.children) return node.children;
  const { value, depth } = node;
  if (!isContainer(value)) return [];
  const entries: [Key, Json][] = Array.isArray(value) ? [...value.entries()] : Object.entries(value);
  node.children = entries.map(([key, child], index) => ({ key, value: child, parent: node, depth: depth + 1, index }));
  return node.children;
}

/** The node and its ancestors, from the root. */
export function lineageOf(node: Node): Node[] {
  const lineage: Node[] = [];
  for (let current: Node | null = node; current; current = current.parent) lineage.unshift(current);
  return lineage;
}

const IDENTIFIER = /^[\p{ID_Start}$_][\p{ID_Continue}$]*$/u;

/** JSONPath of a node: `$.users[0]["first name"]`. */
export function pathOf(node: Node): string {
  const steps = lineageOf(node).map(({ key }) => {
    if (key === null) return "$";
    if (typeof key === "string" && IDENTIFIER.test(key)) return `.${key}`;
    return `[${JSON.stringify(key)}]`;
  });
  return steps.join("");
}

/** Reads a path with or without `$`, or gives `null` if it is not one. */
export function parsePath(path: string): string[] | null {
  const step = /\.?([^.[\]"'\s]+)|\[(\d+)\]|\[("(?:[^"\\]|\\.)*")\]|\['([^']*)'\]/y;
  const text = path.trim();
  const keys: string[] = [];
  step.lastIndex = /^\$(?=[.[]|$)/.test(text) ? 1 : 0;
  while (step.lastIndex < text.length) {
    const match = step.exec(text);
    if (!match) return null;
    const [, name, index, quoted, single] = match;
    try {
      keys.push(name ?? index ?? (quoted ? String(JSON.parse(quoted)) : (single ?? "")));
    } catch {
      return null;
    }
  }
  return keys;
}

export function findNode(root: Node, keys: string[]): Node | null {
  let node: Node | undefined = root;
  for (const key of keys) {
    node = childrenOf(node).find((child) => String(child.key) === key);
    if (!node) return null;
  }
  return node;
}

/** Nodes to open, level by level, until about `limit` nodes are visible. */
export function expand(root: Node, limit: number): Set<Node> {
  const open = new Set<Node>();
  let visible = 1;
  // a Set can grow while it is iterated
  const queue = new Set([root]);
  for (const node of queue) {
    const children = childrenOf(node);
    if (!children.length) continue;
    if (visible + children.length > limit && node !== root) continue;
    visible += children.length;
    open.add(node);
    for (const child of children) if (isContainer(child.value)) queue.add(child);
  }
  return open;
}

/** Visible nodes from top to bottom. No recursion: the depth is up to the document. */
export function flatten(root: Node, open: Set<Node>): Node[] {
  const rows: Node[] = [];
  const stack = [root];
  for (let node = stack.pop(); node; node = stack.pop()) {
    rows.push(node);
    if (!open.has(node)) continue;
    const children = childrenOf(node);
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]!);
  }
  return rows;
}

/** Nodes whose key or value has the text, in the order of the document. */
export function search(root: Node, query: string): Node[] {
  const text = query.toLowerCase();
  if (!text) return [];
  const has = (value: unknown) => String(value).toLowerCase().includes(text);
  const matches: Node[] = [];
  const stack = [root];
  for (let node = stack.pop(); node; node = stack.pop()) {
    const { key, value } = node;
    const inKey = typeof key === "string" && has(key);
    if (inKey || (!isContainer(value) && has(typeof value === "string" ? value : JSON.stringify(value)))) {
      matches.push(node);
    }
    const children = childrenOf(node);
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]!);
  }
  return matches;
}
