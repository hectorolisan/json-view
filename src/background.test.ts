import { beforeEach, expect, it, vi } from "vitest";

const executeScript = vi.fn();
const insertCSS = vi.fn();
const create = vi.fn();
let click: (tab: { id?: number; index: number }) => Promise<void>;

beforeEach(async () => {
  vi.resetModules();
  vi.resetAllMocks();
  vi.stubGlobal("chrome", {
    action: { onClicked: { addListener: (listener: typeof click) => (click = listener) } },
    scripting: { executeScript, insertCSS },
    tabs: { create },
  });
  await import("./background");
});

it("shows the JSON in the same tab", async () => {
  executeScript.mockResolvedValue([{ result: true }]);
  await click({ id: 7, index: 2 });
  expect(executeScript).toHaveBeenLastCalledWith({ target: { tabId: 7 }, files: ["page.js"] });
  expect(insertCSS).toHaveBeenCalledWith({ target: { tabId: 7 }, files: ["page.css"] });
  expect(create).not.toHaveBeenCalled();
});

it("shows the JSON even if the page cannot have the console variable", async () => {
  executeScript.mockImplementation(async ({ world }: { world?: string }) => {
    if (world === "MAIN") throw new Error("sandboxed");
    return [{ result: true }];
  });
  await click({ id: 7, index: 2 });
  expect(insertCSS).toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
});

it("opens the editor next to a tab without JSON", async () => {
  executeScript.mockResolvedValue([{ result: false }]);
  await click({ id: 7, index: 2 });
  expect(create).toHaveBeenCalledWith({ url: "index.html", index: 3 });
  expect(insertCSS).not.toHaveBeenCalled();
});

it("opens the editor on pages where scripts are not allowed", async () => {
  executeScript.mockRejectedValue(new Error("Cannot access a chrome:// URL"));
  await click({ id: 7, index: 0 });
  expect(create).toHaveBeenCalledWith({ url: "index.html", index: 1 });
});
