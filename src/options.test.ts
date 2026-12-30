// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { initOptions } from "./options";
import { DEFAULTS, ORIGINS } from "./settings";

const set = vi.fn();
const request = vi.fn();
const remove = vi.fn();
const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function change(id: string, update: (field: HTMLInputElement) => void) {
  const field = get<HTMLInputElement>(id);
  update(field);
  field.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(get("status").textContent).not.toBe(""));
}

beforeEach(async () => {
  vi.resetAllMocks();
  vi.stubGlobal("chrome", {
    storage: { local: { get: vi.fn().mockResolvedValue({ ...DEFAULTS }), set } },
    permissions: { contains: vi.fn().mockResolvedValue(false), request, remove },
  });
  await initOptions();
});

it("asks for the permission to turn the automatic mode on", async () => {
  request.mockResolvedValue(true);
  await change("auto", (field) => (field.checked = true));
  expect(request).toHaveBeenCalledWith({ origins: ORIGINS });
  expect(set).toHaveBeenCalledWith({ auto: true });
});

it("stays off if the user says no", async () => {
  request.mockResolvedValue(false);
  await change("auto", (field) => (field.checked = true));
  expect(get<HTMLInputElement>("auto").checked).toBe(false);
  expect(set).toHaveBeenCalledWith({ auto: false });
});

it("leaves the mode ready before asking, as the popup may close", async () => {
  request.mockReturnValue(new Promise(() => {}));
  get<HTMLInputElement>("auto").checked = true;
  get("auto").dispatchEvent(new Event("change"));
  expect(set).toHaveBeenCalledWith({ auto: true });
});

it("gives the permission back when it is turned off", async () => {
  await change("auto", (field) => (field.checked = false));
  expect(remove).toHaveBeenCalledWith({ origins: ORIGINS });
});

it("saves the lists only if every line is valid", async () => {
  await change("ignored", (field) => (field.value = "https://\n"));
  expect(get("status").textContent).toContain("No es válido");
  expect(set).not.toHaveBeenCalled();
  get("status").textContent = "";
  await change("ignored", (field) => (field.value = " a.com \n\nb.com/api"));
  expect(set).toHaveBeenCalledWith({ ignored: ["a.com", "b.com/api"] });
});
