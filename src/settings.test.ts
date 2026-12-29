import { expect, it } from "vitest";
import { DEFAULTS, isContentType, isSite, shouldFormat } from "./settings";

const settings = { ...DEFAULTS, auto: true };

it("does nothing until it is turned on", () => {
  expect(shouldFormat("https://a.com/", "application/json", DEFAULTS)).toBe(false);
});

it("formats only the chosen types", () => {
  for (const type of ["application/json", "application/ld+json", "text/json"]) {
    expect(shouldFormat("https://a.com/", type, settings), type).toBe(true);
  }
  for (const type of ["text/plain", "application/xml", "application/json5"]) {
    expect(shouldFormat("https://a.com/", type, settings), type).toBe(false);
  }
});

it("ignores a site with its subdomains, or a part of it", () => {
  const ignored = ["example.com", "*.wild.org", "https://api.dev/v1", "localhost:3000"];
  const isShown = (url: string) => shouldFormat(url, "application/json", { ...settings, ignored });
  for (const url of [
    "https://example.com/a",
    "http://api.example.com:8080/",
    "https://a.wild.org/",
    "https://api.dev/v1/users",
    "http://localhost:3000/",
  ]) {
    expect(isShown(url), url).toBe(false);
  }
  for (const url of ["https://notexample.com/", "https://api.dev/v2", "http://localhost:4000/"]) {
    expect(isShown(url), url).toBe(true);
  }
});

it("checks what the user writes", () => {
  expect(["text/plain", "application/*+json"].every(isContentType)).toBe(true);
  expect(["json", "a b/c", "*/*/*", ""].some(isContentType)).toBe(false);
  expect(isSite("example.com/api")).toBe(true);
  expect(["exa mple.com", "https://"].some(isSite)).toBe(false);
});
