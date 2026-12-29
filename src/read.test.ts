// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { readJson } from "./read";

const page = globalThis as { json?: unknown; jsonViewText?: string | undefined };

function open(body: string, contentType: string) {
  document.body.innerHTML = body;
  vi.spyOn(document, "contentType", "get").mockReturnValue(contentType);
}

afterEach(() => {
  vi.restoreAllMocks();
  delete page.json;
  delete page.jsonViewText;
});

it("reads the text of a JSON response", () => {
  open('<pre>{"a":1.0}</pre><div class="json-formatter-container"></div>', "application/json");
  expect(readJson(false)).toBe(true);
  expect(page.jsonViewText).toBe('{"a":1.0}');
  expect(page.json).toBeUndefined();
});

it("publishes the value for the console", () => {
  open('<pre>{"a":1}</pre>', "application/json");
  expect(readJson(true)).toBe(true);
  expect(page.json).toEqual({ a: 1 });
});

it("reads JSON served as HTML, but not websites", () => {
  open("[1,2]", "text/html");
  expect(readJson(false)).toBe(true);
  open("<pre>[1,2]</pre>", "text/html");
  expect(readJson(false)).toBe(false);
});

it("rejects other texts", () => {
  for (const text of ["hola", "42", "null", '{"a":']) {
    open(`<pre>${text}</pre>`, "text/plain");
    expect(readJson(false), text).toBe(false);
  }
});

it("does not use anything outside its body, because it is injected as text", () => {
  open("<pre>[1]</pre>", "application/json");
  // oxlint-disable-next-line no-new-func, typescript/no-implied-eval
  expect(new Function(`return (${readJson})(false)`)()).toBe(true);
});
