import { summarize } from "./dom";
import { isContainer } from "./json";
import { childrenOf, lineageOf, type Node } from "./tree";
import type { View } from "./view";

const NS = "http://www.w3.org/2000/svg";
/** Children drawn at once. The rest is one step away, so that a long list does not freeze the page. */
export const PAGE = 50;
const LONGEST = 28;
/** Width of a character of the 12px mono font. */
const CHAR = 7.2;
const HEIGHT = 24;
const ROW = 32;
const GAP = 56;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 3;

/** A node of the tree, or a step to other children of `node` that start at `from`. */
export interface Box {
  node: Node;
  from?: number;
  label: string;
  value: string;
  color: string;
  x: number;
  y: number;
  width: number;
  parent: Box | null;
}

const cut = (text: string) => (text.length > LONGEST ? `${text.slice(0, LONGEST)}…` : text);

/** Places every visible node: a column for each level, and each parent centered on its children. */
export function layout(root: Node, open: Set<Node>, pages: Map<Node, number>): Box[] {
  const boxes: Box[] = [];
  const widths: number[] = [];
  let bottom = 0;

  function add(node: Node, parent: Box | null, label: string, value: string, color: string, from?: number) {
    const width = (label.length + value.length + (value ? 1 : 0)) * CHAR + 20;
    const box: Box = { node, label, value, color, x: 0, y: 0, width, parent };
    if (from !== undefined) box.from = from;
    const depth = parent ? node.depth + (from === undefined ? 0 : 1) : 0;
    widths[depth] = Math.max(widths[depth] ?? 0, width);
    boxes.push(box);
    return { box, depth };
  }

  const placed: { box: Box; depth: number }[] = [];
  function place(node: Node, parent: Box | null): Box {
    const [value, color] = summarize(node.value, LONGEST);
    const label = cut(String(node.key ?? "$"));
    const current = add(node, parent, isContainer(node.value) ? label : `${label}:`, value, color);
    placed.push(current);
    const { box } = current;
    const children = childrenOf(node);
    if (!open.has(node) || !children.length) {
      box.y = bottom;
      bottom += ROW;
      return box;
    }
    const start = pages.get(node) ?? 0;
    const end = start + PAGE;
    const step = (from: number, text: string) => {
      const more = add(node, box, text, "", "", from);
      placed.push(more);
      more.box.y = bottom;
      bottom += ROW;
      return more.box;
    };
    const column: Box[] = [];
    if (start > 0) column.push(step(start - PAGE, `↑ ${start} más`));
    for (const child of children.slice(start, end)) column.push(place(child, box));
    if (end < children.length) column.push(step(end, `↓ ${children.length - end} más`));
    box.y = (column[0]!.y + column.at(-1)!.y) / 2;
    return box;
  }
  place(root, null);

  const columns: number[] = [];
  let x = 0;
  for (const width of widths) {
    columns.push(x);
    x += width + GAP;
  }
  for (const { box, depth } of placed) box.x = columns[depth]!;
  return boxes;
}

function draw<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number>, text = "") {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  node.textContent = text;
  return node;
}

export interface ChartView extends View {
  zoom(factor: number): void;
  fit(): void;
}

export function createChartView(container: HTMLElement, onSelect: (node: Node) => void): ChartView {
  const canvas = draw("g", {});
  const svg = draw("svg", { class: "size-full touch-none", role: "group", "aria-label": "JSON en diagrama" });
  svg.append(canvas);
  container.replaceChildren(svg);

  let root: Node | null = null;
  let open = new Set<Node>();
  let pages = new Map<Node, number>();
  let marked = new Set<Node>();
  let selected: Node | null = null;
  let boxes: Box[] = [];
  /** Position and scale of the drawing in the container. */
  let view = { x: 0, y: 0, scale: 1 };
  /** The size is only known once the view is on screen. */
  let isFitted = false;

  function move(next: Partial<typeof view>) {
    view = { ...view, ...next };
    canvas.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.scale})`);
  }

  function renderBox(box: Box, index: number) {
    const { node, from, label, value, color, x, y, width } = box;
    const isStep = from !== undefined;
    const isSelected = !isStep && node === selected;
    const canOpen = !isStep && childrenOf(node).length > 0;
    const group = draw("g", {
      transform: `translate(${x} ${y})`,
      role: "button",
      tabindex: 0,
      "data-box": index,
      "aria-label": `${label} ${value}`,
      class: "group cursor-pointer outline-none",
    });
    if (canOpen) group.setAttribute("aria-expanded", String(open.has(node)));
    if (isSelected) group.setAttribute("data-selected", "");
    const fill = !isStep && marked.has(node) ? "fill-match" : canOpen && !open.has(node) ? "fill-muted" : "fill-card";
    const stroke = isSelected ? "stroke-foreground" : "stroke-border group-hover:stroke-muted-foreground";
    const text = draw("text", { x: 10, y: 16, class: "fill-foreground font-mono text-[12px] select-none" });
    text.append(draw("tspan", isStep ? { class: "fill-muted-foreground" } : {}, label));
    const colors: Record<string, string> = {
      "text-string": "fill-string",
      "text-number": "fill-number",
      "text-literal": "fill-literal",
    };
    if (value) text.append(draw("tspan", { dx: CHAR, class: colors[color] ?? "fill-muted-foreground" }, value));
    group.append(
      draw("rect", {
        width,
        height: HEIGHT,
        rx: 6,
        class: `${fill} ${stroke} group-focus-visible:stroke-foreground group-focus-visible:stroke-2`,
      }),
      text,
    );
    return group;
  }

  function renderLink({ parent, x, y }: Box) {
    if (!parent) return [];
    const [x1, y1, y2] = [parent.x + parent.width, parent.y + HEIGHT / 2, y + HEIGHT / 2];
    const middle = (x1 + x) / 2;
    return [
      draw("path", {
        d: `M${x1} ${y1}C${middle} ${y1} ${middle} ${y2} ${x} ${y2}`,
        class: "fill-none stroke-muted-foreground/50",
      }),
    ];
  }

  const boxOf = (node: Node) => boxes.find((box) => box.node === node && box.from === undefined);

  function render() {
    if (!root) return;
    boxes = layout(root, open, pages);
    canvas.replaceChildren(...boxes.flatMap(renderLink), ...boxes.map(renderBox));
  }

  /** Draws again with a node in the same place of the screen, and with the focus. */
  function renderAround(node: Node) {
    const before = boxOf(node);
    render();
    const after = boxOf(node);
    if (!before || !after) return;
    move({ x: view.x + (before.x - after.x) * view.scale, y: view.y + (before.y - after.y) * view.scale });
    canvas.querySelector<SVGElement>(`[data-box="${boxes.indexOf(after)}"]`)?.focus({ preventScroll: true });
  }

  /** Moves the drawing only if the box is off screen. */
  function reveal(box: Box) {
    const { clientWidth, clientHeight } = container;
    const left = view.x + box.x * view.scale;
    const top = view.y + box.y * view.scale;
    if (left < 0 || left + box.width * view.scale > clientWidth) {
      move({ x: (clientWidth - box.width * view.scale) / 2 - box.x * view.scale });
    }
    if (top < 0 || top + HEIGHT * view.scale > clientHeight) {
      move({ y: (clientHeight - HEIGHT * view.scale) / 2 - box.y * view.scale });
    }
  }

  function fit(minimum = MIN_ZOOM) {
    const { clientWidth, clientHeight } = container;
    const width = Math.max(...boxes.map((box) => box.x + box.width));
    const height = Math.max(...boxes.map(({ y }) => y)) + HEIGHT;
    const scale = Math.max(minimum, Math.min(1, (clientWidth - 48) / width, (clientHeight - 48) / height));
    // the root is always on screen, even if the rest does not fit
    const x = Math.max(24, (clientWidth - width * scale) / 2);
    const middle = height * scale > clientHeight ? boxes[0]!.y + HEIGHT / 2 : height / 2;
    move({ scale, x, y: clientHeight / 2 - middle * scale });
  }

  function zoom(factor: number, x = container.clientWidth / 2, y = container.clientHeight / 2) {
    const scale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.scale * factor));
    const ratio = scale / view.scale;
    move({ scale, x: x - (x - view.x) * ratio, y: y - (y - view.y) * ratio });
  }

  const boxAt = (target: EventTarget | null) => {
    const group = target instanceof Element ? target.closest("[data-box]") : null;
    return group ? boxes[Number(group.getAttribute("data-box"))] : undefined;
  };

  function activate(box: Box) {
    const { node, from } = box;
    if (from !== undefined) {
      pages.set(node, from);
    } else {
      selected = node;
      onSelect(node);
      if (childrenOf(node).length && !open.delete(node)) open.add(node);
    }
    renderAround(node);
  }

  let drag: { x: number; y: number; moved: boolean } | null = null;
  svg.addEventListener("pointerdown", ({ button, clientX, clientY }) => {
    if (button === 0) drag = { x: clientX - view.x, y: clientY - view.y, moved: false };
  });
  svg.addEventListener("pointermove", ({ clientX, clientY, pointerId }) => {
    if (!drag) return;
    const [x, y] = [clientX - drag.x, clientY - drag.y];
    if (!drag.moved && Math.hypot(x - view.x, y - view.y) < 4) return;
    drag.moved = true;
    svg.setPointerCapture(pointerId);
    move({ x, y });
  });
  svg.addEventListener("pointercancel", () => (drag = null));
  svg.addEventListener("click", ({ target }) => {
    const wasDragged = drag?.moved;
    drag = null;
    const box = boxAt(target);
    if (box && !wasDragged) activate(box);
  });
  svg.addEventListener("keydown", (event) => {
    const box = boxAt(event.target);
    if (!box || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    activate(box);
  });
  svg.addEventListener("focusin", ({ target }) => {
    const box = boxAt(target);
    if (box && target instanceof Element && target.matches(":focus-visible")) reveal(box);
  });
  svg.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const { left, top } = container.getBoundingClientRect();
      zoom(Math.exp(-event.deltaY * 0.0015), event.clientX - left, event.clientY - top);
    },
    { passive: false },
  );

  return {
    show(next, nodes) {
      if (next !== root) pages = new Map();
      root = next;
      open = nodes;
      isFitted = false;
    },
    select(node) {
      selected = node;
      for (const { parent, index } of lineageOf(node)) {
        if (!parent) continue;
        open.add(parent);
        const start = pages.get(parent) ?? 0;
        if (index < start || index >= start + PAGE) pages.set(parent, index - (index % PAGE));
      }
      render();
      if (!isFitted) fit(0.6);
      isFitted = true;
      const box = boxOf(node);
      if (box) reveal(box);
    },
    mark(matches) {
      marked = new Set(matches);
      if (isFitted) render();
    },
    nodeAt: (target) => boxAt(target)?.node ?? null,
    zoom: (factor) => zoom(factor),
    fit: () => fit(),
  };
}
