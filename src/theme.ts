import { element } from "./dom";

/** The system decides unless the user picks one. Shared by every page through the storage of the extension. */
export async function initTheme() {
  const select = element("theme", HTMLSelectElement);
  const apply = (theme: unknown) => {
    select.value = theme === "light" || theme === "dark" ? theme : "system";
    document.documentElement.dataset["theme"] = select.value;
  };
  select.addEventListener("change", () => {
    apply(select.value);
    void chrome.storage.local.set({ theme: select.value });
  });
  apply((await chrome.storage.local.get("theme"))["theme"]);
}
