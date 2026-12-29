// @vitest-environment jsdom
import { expect, it } from "vitest";
import { convert } from "./convert";

const read = (text: string, name: string) => JSON.parse(convert(text, name)) as unknown;

it("leaves JSON as it is", () => {
  expect(convert("[1.0]", "a.json")).toBe("[1.0]");
});

it("reads YAML, with every digit of big integers", () => {
  expect(read("name: Ana\ntags: [a, b]\nactive: true", "a.yml")).toEqual({
    name: "Ana",
    tags: ["a", "b"],
    active: true,
  });
  expect(convert("id: 12345678901234567890", "a.YAML")).toContain("12345678901234567890");
});

it("reads several YAML documents as an array", () => {
  expect(read("a: 1\n---\nb: 2", "a.yaml")).toEqual([{ a: 1 }, { b: 2 }]);
});

it("says where the YAML is wrong", () => {
  expect(() => convert("a: 1\nb: [1", "a.yaml")).toThrow("Error en la línea 2");
  expect(() => convert("", "a.yaml")).toThrow("vacío");
});

it("stops a YAML bomb", () => {
  const levels = Array.from({ length: 12 }, (_, i) => `l${i + 1}: &l${i + 1} [${Array(9).fill(`*l${i}`).join(",")}]`);
  expect(() => convert(["l0: &l0 [x]", ...levels].join("\n"), "a.yaml")).toThrow("alias");
});

it("reads XML", () => {
  const xml = `<?xml version="1.0"?><shop id="7"><item>Uno</item><item size="L">Dos</item><empty/><note><![CDATA[a < b]]></note></shop>`;
  expect(read(xml, "a.xml")).toEqual({
    shop: { "@id": "7", item: ["Uno", { "@size": "L", "#text": "Dos" }], empty: "", note: "a < b" },
  });
});

it("rejects invalid XML", () => {
  expect(() => convert("<a><b></a>", "a.xml")).toThrow();
});
