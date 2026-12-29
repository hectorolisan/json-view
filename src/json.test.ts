import { expect, it } from "vitest";
import { describeError, isContainer, parseJson } from "./json";

const errorOf = (text: string) => {
  try {
    parseJson(text);
  } catch (error) {
    return describeError(error);
  }
  return "";
};

it("keeps numbers as they were written", () => {
  const text = '{"id":12345678901234567890,"price":1.0,"big":1e3,"zero":-0,"plain":5}';
  expect(JSON.stringify(parseJson(text))).toBe(text);
});

it("does not take a number with its own text for an object", () => {
  expect(isContainer(parseJson("1.0"))).toBe(false);
  expect(isContainer(parseJson("null"))).toBe(false);
  expect(isContainer(parseJson("{}"))).toBe(true);
});

it("keeps __proto__ as a normal key", () => {
  const value = parseJson('{"__proto__":{"admin":true}}');
  expect(Object.keys(value as object)).toEqual(["__proto__"]);
  expect((value as { admin?: boolean }).admin).toBeUndefined();
});

it("says where the error is", () => {
  expect(errorOf('{\n  "a": 1,\n}')).toBe("Error en la línea 3, columna 1");
  expect(errorOf("[1,2,x]")).toBe("Carácter inesperado: x");
  expect(errorOf("[".repeat(1e5) + "]".repeat(1e5))).toBe("El JSON tiene demasiados niveles");
  expect(errorOf('{"a":')).toBe("El JSON está incompleto");
});
