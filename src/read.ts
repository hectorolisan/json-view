/**
 * Finds the JSON of a page. Injected as text: it cannot use anything outside its body.
 * `publish` leaves it as `json` in the console; otherwise its text is kept for `page.js`.
 */
export function readJson(publish: boolean): boolean {
  const { body, contentType } = document;
  // a normal website, unless it is only text: some servers send JSON as HTML
  if (!body || (contentType === "text/html" && body.childElementCount)) return false;
  const text = (body.querySelector(":scope > pre") ?? body).textContent;
  try {
    const json: unknown = JSON.parse(text);
    if (typeof json !== "object" || json === null) return false;
    Object.assign(globalThis, publish ? { json } : { jsonViewText: text });
    return true;
  } catch {
    return false;
  }
}
