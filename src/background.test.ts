import { beforeEach, expect, it, vi } from "vitest";
import { DEFAULTS } from "./settings";

const executeScript = vi.fn();
const insertCSS = vi.fn();
const create = vi.fn();
const registerContentScripts = vi.fn();
const unregisterContentScripts = vi.fn();
const getRegisteredContentScripts = vi.fn();
const contains = vi.fn();
const get = vi.fn();
const openOptionsPage = vi.fn();
const setPopup = vi.fn();
const openPopup = vi.fn();
let click: (tab: { id?: number; index: number }) => Promise<void>;
let install: () => void;
let message: (message: unknown, sender: unknown) => void;

beforeEach(async () => {
  vi.resetModules();
  vi.resetAllMocks();
  vi.stubGlobal("chrome", {
    action: { setPopup, openPopup, onClicked: { addListener: (listener: typeof click) => (click = listener) } },
    permissions: { contains, onAdded: { addListener: vi.fn() }, onRemoved: { addListener: vi.fn() } },
    runtime: {
      id: "self",
      openOptionsPage,
      onInstalled: { addListener: (listener: typeof install) => (install = listener) },
      onMessage: { addListener: (listener: typeof message) => (message = listener) },
    },
    scripting: {
      executeScript,
      insertCSS,
      registerContentScripts,
      unregisterContentScripts,
      getRegisteredContentScripts,
    },
    storage: { local: { get, onChanged: { addListener: vi.fn() } } },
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

it("registers the automatic mode only with the setting and the permission", async () => {
  getRegisteredContentScripts.mockResolvedValue([]);
  get.mockResolvedValue({ ...DEFAULTS, auto: true });
  contains.mockResolvedValue(false);
  install();
  await vi.waitFor(() => expect(getRegisteredContentScripts).toHaveBeenCalledTimes(1));
  expect(registerContentScripts).not.toHaveBeenCalled();
  contains.mockResolvedValue(true);
  install();
  await vi.waitFor(() => expect(registerContentScripts).toHaveBeenCalledTimes(1));
});

it("removes the script when the mode is off", async () => {
  getRegisteredContentScripts.mockResolvedValue([{ id: "auto" }]);
  get.mockResolvedValue(DEFAULTS);
  install();
  await vi.waitFor(() => expect(unregisterContentScripts).toHaveBeenCalledWith({ ids: ["auto"] }));
});

it("opens the settings in a popup that the icon does not keep", async () => {
  openPopup.mockRejectedValueOnce(new Error("no active window"));
  for (const times of [1, 2]) {
    message({ type: "options" }, { id: "self", tab: { id: 7, windowId: 3 } });
    await vi.waitFor(() => expect(setPopup).toHaveBeenCalledTimes(times * 2));
    expect(setPopup).toHaveBeenLastCalledWith({ tabId: 7, popup: "" });
  }
  expect(setPopup).toHaveBeenCalledWith({ tabId: 7, popup: "options.html" });
  expect(openPopup).toHaveBeenLastCalledWith({ windowId: 3 });
  // only when the popup fails
  expect(openOptionsPage).toHaveBeenCalledTimes(1);
});

it("formats a detected page, unless it comes from elsewhere or is ignored", async () => {
  executeScript.mockResolvedValue([{ result: true }]);
  get.mockResolvedValue({ ...DEFAULTS, auto: true, ignored: ["b.com"] });
  const detected = { type: "detected", contentType: "application/json" };
  const sender = { id: "self", tab: { id: 7 }, url: "https://a.com/", frameId: 0 };
  message(detected, { ...sender, id: "other" });
  message(detected, { ...sender, frameId: 3 });
  message(detected, { ...sender, url: "https://b.com/" });
  await new Promise((done) => setTimeout(done));
  expect(executeScript).not.toHaveBeenCalled();
  message(detected, sender);
  await vi.waitFor(() => expect(insertCSS).toHaveBeenCalled());
});
