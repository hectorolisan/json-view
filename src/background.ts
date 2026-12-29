import { readJson } from "./read";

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
