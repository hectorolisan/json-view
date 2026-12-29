import { create, summarize } from "./dom";
import { isContainer } from "./json";
import { childrenOf, flatten, type Node } from "./tree";

/** Height of a row in px, the same as `h-6`. */
const ROW = 24;
const OVERSCAN = 10;
const LONGEST = 1000;

export interface TreeView {
  /** Draws the visible rows of a tree. `open` is changed by the view. */
  show(root: Node, open: Set<Node>): void;
  select(node: Node): void;
  selectRow(index: number): void;
  mark(matches: Node[]): void;
}

/** Only the rows on screen are in the page, so that a huge document stays fast. */
export function createTreeView(container: HTMLElement, onSelect: (node: Node) => void): TreeView {
  // shortcut: browsers cap the height of an element, so rows past 1.3 million cannot be reached
  const sizer = create("div", "w-max min-w-full");
  const list = create("div", "");
  list.role = "presentation";
  sizer.role = "presentation";
  sizer.append(list);
  container.replaceChildren(sizer);

  let rows: Node[] = [];
  let open = new Set<Node>();
  let selected = 0;
  let marked = new Set<Node>();

  function renderRow(node: Node, index: number) {
    const row = create("div", "flex h-6 items-center rounded-md pr-3 whitespace-pre hover:bg-muted");
    row.id = `row-${index}`;
    row.role = "treeitem";
    row.dataset["index"] = String(index);
    row.style.paddingLeft = `${node.depth * 18 + 4}px`;
    row.ariaLevel = String(node.depth + 1);
    row.ariaPosInSet = String(node.index + 1);
    row.ariaSetSize = String(node.parent ? childrenOf(node.parent).length : 1);
    row.ariaSelected = String(index === selected);
    if (marked.has(node)) row.classList.add("bg-match");
    if (index === selected) row.classList.add("outline", "-outline-offset-1", "outline-muted-foreground");

    const arrow = create("span", "w-4 shrink-0 text-center text-[10px] text-muted-foreground");
    arrow.ariaHidden = "true";
    if (childrenOf(node).length) {
      row.ariaExpanded = String(open.has(node));
      row.classList.add("cursor-pointer");
      arrow.textContent = open.has(node) ? "▼" : "▶";
    }
    const [text, color] = summarize(node.value, LONGEST);
    const key = create("span", typeof node.key === "number" ? "text-muted-foreground" : "", String(node.key ?? "$"));
    row.append(arrow, key, create("span", "text-muted-foreground", ": "), create("span", color, text));
    return row;
  }

  function render() {
    const start = Math.max(0, Math.floor(container.scrollTop / ROW) - OVERSCAN);
    const end = Math.ceil((container.scrollTop + container.clientHeight) / ROW) + OVERSCAN;
    sizer.style.height = `${rows.length * ROW}px`;
    list.style.transform = `translateY(${start * ROW}px)`;
    list.replaceChildren(...rows.slice(start, end).map((node, i) => renderRow(node, start + i)));
    container.setAttribute("aria-activedescendant", `row-${selected}`);
  }

  function scrollToSelected() {
    const top = selected * ROW;
    const { scrollTop, clientHeight } = container;
    if (top < scrollTop) container.scrollTop = top;
    else if (top + ROW > scrollTop + clientHeight) container.scrollTop = top + ROW - clientHeight;
  }

  function goTo(index: number) {
    selected = Math.min(Math.max(index, 0), rows.length - 1);
    scrollToSelected();
    render();
    const node = rows[selected];
    if (node) onSelect(node);
  }

  function toggle(node: Node) {
    if (!open.delete(node)) open.add(node);
    rows = flatten(rows[0]!, open);
    render();
  }

  container.addEventListener("scroll", render);
  // it also draws the rows when the view stops being hidden
  if ("ResizeObserver" in globalThis) new ResizeObserver(render).observe(container);

  container.addEventListener("click", ({ target }) => {
    const row = target instanceof Element ? target.closest<HTMLElement>("[data-index]") : null;
    if (!row) return;
    const index = Number(row.dataset["index"]);
    goTo(index);
    if (childrenOf(rows[index]!).length) toggle(rows[index]!);
  });

  container.addEventListener("keydown", (event) => {
    const node = rows[selected];
    if (!node || event.ctrlKey || event.metaKey || event.altKey) return;
    const canOpen = isContainer(node.value) && childrenOf(node).length > 0;
    const page = Math.max(1, Math.floor(container.clientHeight / ROW) - 1);
    const actions: Record<string, () => void> = {
      ArrowDown: () => goTo(selected + 1),
      ArrowUp: () => goTo(selected - 1),
      PageDown: () => goTo(selected + page),
      PageUp: () => goTo(selected - page),
      Home: () => goTo(0),
      End: () => goTo(rows.length - 1),
      ArrowRight: () => (canOpen && !open.has(node) ? toggle(node) : goTo(canOpen ? selected + 1 : selected)),
      ArrowLeft: () => (open.has(node) ? toggle(node) : goTo(node.parent ? rows.indexOf(node.parent) : 0)),
      Enter: () => canOpen && toggle(node),
      " ": () => canOpen && toggle(node),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  });

  return {
    show(root, nodes) {
      open = nodes;
      const current = rows[selected];
      rows = flatten(root, open);
      selected = Math.max(0, current ? rows.indexOf(current) : 0);
      render();
    },
    select(node) {
      for (let parent = node.parent; parent; parent = parent.parent) open.add(parent);
      rows = flatten(rows[0]!, open);
      selected = rows.indexOf(node);
      // the height has to be there before scrolling
      render();
      scrollToSelected();
      render();
    },
    selectRow: goTo,
    mark(matches) {
      marked = new Set(matches);
      render();
    },
  };
}
