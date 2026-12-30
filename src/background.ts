import { readJson } from "./read";
import { loadSettings, ORIGINS, shouldFormat } from "./settings";

const SCRIPT = "auto";

/** Replaces the JSON of a tab with the viewer. Gives `false` if the tab has no JSON. */
async function showJson(tabId: number) {
  const target = { tabId };
  const [found] = await chrome.scripting.executeScript({ target, func: readJson, args: [false] });
  if (!found?.result) return false;
  try {
    await chrome.scripting.executeScript({ target, world: "MAIN", func: readJson, args: [true] });
  } catch {
    // sandboxed pages run no scripts of their own: only the console variable is lost
  }
  await chrome.scripting.insertCSS({ target, files: ["page.css"] });
  await chrome.scripting.executeScript({ target, files: ["page.js"] });
  return true;
}

chrome.action.onClicked.addListener(async (tab) => {
  // the browser does not allow scripts on its own pages
  const shown = tab.id !== undefined && (await showJson(tab.id).catch(() => false));
  if (!shown) await chrome.tabs.create({ url: "index.html", index: tab.index + 1 });
});

/** Opens the settings in the popup of the icon. */
async function openSettings({ id: tabId, windowId }: chrome.tabs.Tab) {
  await chrome.action.setPopup({ tabId, popup: "options.html" });
  try {
    await chrome.action.openPopup({ windowId });
  } catch {
    await chrome.runtime.openOptionsPage();
  } finally {
    // with a popup, the click on the icon would not show the JSON
    await chrome.action.setPopup({ tabId, popup: "" });
  }
}

/** Adds or removes the script of the automatic mode, as the settings and the permission say. */
async function syncAuto() {
  const { auto } = await loadSettings();
  const isWanted = auto && (await chrome.permissions.contains({ origins: ORIGINS }));
  const registered = await chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT] });
  if (isWanted === registered.length > 0) return;
  if (isWanted) {
    await chrome.scripting.registerContentScripts([
      { id: SCRIPT, matches: ORIGINS, js: ["detect.js"], runAt: "document_end" },
    ]);
  } else {
    await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT] });
  }
}

// one at a time: turning the mode off fires two events
let queue = Promise.resolve();
const sync = () => void (queue = queue.then(syncAuto).catch(console.error));

// an update of the extension removes the registered scripts
chrome.runtime.onInstalled.addListener(sync);
chrome.permissions.onAdded.addListener(sync);
chrome.permissions.onRemoved.addListener(sync);
chrome.storage.local.onChanged.addListener((changes) => {
  if ("auto" in changes) sync();
});

chrome.runtime.onMessage.addListener((message: { type?: unknown; contentType?: unknown }, sender) => {
  if (sender.id !== chrome.runtime.id) return;
  const { tab, url, frameId } = sender;
  if (message.type === "options" && tab) void openSettings(tab).catch(console.error);
  if (message.type !== "detected" || tab?.id === undefined || !url || frameId !== 0) return;
  const tabId = tab.id;
  void loadSettings().then((settings) => {
    if (shouldFormat(url, String(message.contentType), settings)) return showJson(tabId);
    return false;
  });
});
