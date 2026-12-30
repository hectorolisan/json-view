import credits from "./credits.html?raw";
import { element } from "./dom";
import layout from "./options.html?raw";
import { isContentType, isSite, loadSettings, ORIGINS } from "./settings";

export async function initOptions() {
  document.body.innerHTML = layout + credits;
  const { theme } = await chrome.storage.local.get("theme");
  if (theme === "light" || theme === "dark") document.documentElement.dataset["theme"] = theme;

  const status = element("status", HTMLElement);
  const auto = element("auto", HTMLInputElement);
  const settings = await loadSettings();
  // the permission can also be removed from the settings of the browser
  auto.checked = settings.auto && (await chrome.permissions.contains({ origins: ORIGINS }));

  auto.addEventListener("change", async () => {
    if (auto.checked) {
      // the question of the browser can close the popup: the service worker turns the mode on when the answer is yes
      void chrome.storage.local.set({ auto: true });
      auto.checked = await chrome.permissions.request({ origins: ORIGINS }).catch(() => false);
    }
    const isOn = auto.checked;
    await chrome.storage.local.set({ auto: isOn });
    if (!isOn) await chrome.permissions.remove({ origins: ORIGINS });
    status.textContent = isOn ? "Modo automático activado" : "Modo automático desactivado";
  });

  const initList = (id: "contentTypes" | "ignored", isValid: (line: string) => boolean) => {
    const area = element(id, HTMLTextAreaElement);
    area.value = settings[id].join("\n");
    area.addEventListener("change", async () => {
      const lines = area.value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const wrong = lines.find((line) => !isValid(line));
      area.ariaInvalid = String(wrong !== undefined);
      if (wrong === undefined) await chrome.storage.local.set({ [id]: lines });
      status.textContent = wrong === undefined ? "Ajustes guardados" : `No se ha guardado. No es válido: ${wrong}`;
    });
  };
  initList("contentTypes", isContentType);
  initList("ignored", isSite);
}
