export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

type Reviver = (key: string, value: Json, context: { source: string }) => Json;

// not in the types of TypeScript yet
declare global {
  interface JSON {
    parse(text: string, reviver: Reviver): Json;
    rawJSON(text: string): { [key: string]: Json };
    isRawJSON(value: unknown): boolean;
  }
}

/** Numbers that would change when written again (more than 15 digits, 1.0, 1e3) keep their original text. */
export function parseJson(text: string): Json {
  return JSON.parse(text, (_key, value, { source }) =>
    typeof value === "number" && source !== String(value) ? JSON.rawJSON(source) : value,
  );
}

export function isContainer(value: Json): value is Json[] | { [key: string]: Json } {
  return typeof value === "object" && value !== null && !JSON.isRawJSON(value);
}

/** Says in Spanish where the text stops being JSON, from the messages of V8. */
export function describeError(error: unknown): string {
  if (error instanceof RangeError) return "El JSON tiene demasiados niveles";
  const message = error instanceof Error ? error.message : "";
  const position = /\(line (\d+) column (\d+)\)/.exec(message);
  if (position) return `Error en la línea ${position[1]}, columna ${position[2]}`;
  if (message.includes("end of JSON input")) return "El JSON está incompleto";
  const token = /^Unexpected token '(.+?)'/su.exec(message);
  return token ? `Carácter inesperado: ${token[1]}` : "El JSON no es válido";
}
