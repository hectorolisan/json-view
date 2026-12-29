import type { Node } from "./tree";

/** What the tree and the chart have in common. */
export interface View {
  /** Sets the document. `open` is changed by the view. Nothing is drawn until `select`. */
  show(root: Node, open: Set<Node>): void;
  /** Draws the view with a node selected and on screen. */
  select(node: Node): void;
  mark(matches: Node[]): void;
  nodeAt(target: EventTarget | null): Node | null;
}
