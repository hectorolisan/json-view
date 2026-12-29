import { expect, it } from "vitest";
import { layout, PAGE } from "./chart-view";
import { parseJson } from "./json";
import { childrenOf, createRoot, expand } from "./tree";

const NO_PAGES = new Map();

it("centers each parent on its children, without overlaps", () => {
  const root = createRoot(parseJson('{"a":{"b":1,"c":2},"d":3}'));
  const boxes = layout(root, expand(root, Infinity), NO_PAGES);
  const [top, a, b, c, d] = boxes;
  expect(boxes.map(({ label }) => label)).toEqual(["$", "a", "b:", "c:", "d:"]);
  expect(a!.y).toBe((b!.y + c!.y) / 2);
  expect(top!.y).toBe((a!.y + d!.y) / 2);
  expect(new Set([b!.y, c!.y, d!.y]).size).toBe(3);
  for (const box of boxes) if (box.parent) expect(box.x).toBeGreaterThan(box.parent.x + box.parent.width);
});

it("draws a long list in pages, with steps to the previous and next ones", () => {
  const root = createRoot(parseJson(`[${"0,".repeat(119)}0]`));
  const labels = (start: number) =>
    layout(root, new Set([root]), new Map([[root, start]]))
      .filter(({ from }) => from !== undefined)
      .map(({ label, from }) => [label, from]);
  expect(labels(0)).toEqual([["↓ 70 más", PAGE]]);
  expect(labels(PAGE)).toEqual([
    ["↑ 50 más", 0],
    ["↓ 20 más", 2 * PAGE],
  ]);
  expect(labels(2 * PAGE)).toEqual([["↑ 100 más", PAGE]]);
});

it("cuts long keys and values", () => {
  const root = createRoot(parseJson(`{"${"k".repeat(100)}":"${"v".repeat(100)}"}`));
  const box = layout(root, new Set([root]), NO_PAGES)[1]!;
  expect(box.node).toBe(childrenOf(root)[0]);
  expect(box.width).toBeLessThan(500);
});
