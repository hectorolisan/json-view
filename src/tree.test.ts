import { expect, it } from "vitest";
import { parseJson } from "./json";
import { childrenOf, createRoot, expand, findNode, flatten, parsePath, pathOf, search } from "./tree";

const root = createRoot(
  parseJson('{"users":[{"first name":"Ana","age":30},{"first name":"Luis","age":41}],"a.b":{"it\'s":null},"empty":[]}'),
);
const all = expand(root, Infinity);

it("finds every node again from its path", () => {
  for (const node of flatten(root, all)) expect(findNode(root, parsePath(pathOf(node))!)).toBe(node);
});

it("writes paths as JSONPath", () => {
  const paths = flatten(root, all).map(pathOf);
  expect(paths).toContain('$.users[1]["first name"]');
  expect(paths).toContain('$["a.b"]["it\'s"]');
});

it("reads paths written in other ways", () => {
  for (const path of ["$.users[0].age", "users[0].age", "users.0.age", "$['users'][0]['age']", " .users[0].age "]) {
    expect(parsePath(path), path).toEqual(["users", "0", "age"]);
  }
  expect(parsePath("$")).toEqual([]);
  expect(parsePath("$price")).toEqual(["$price"]);
  for (const path of ["users[", "users[0", "a..b", 'a["\\x"]']) expect(parsePath(path), path).toBeNull();
});

it("gives nothing for a path that does not exist", () => {
  expect(findNode(root, ["users", "9"])).toBeNull();
  expect(findNode(root, ["toString"])).toBeNull();
});

it("shows only what is open", () => {
  expect(flatten(root, new Set())).toEqual([root]);
  expect(flatten(root, new Set([root])).map(({ key }) => key)).toEqual([null, "users", "a.b", "empty"]);
});

it("opens level by level up to a limit, and always the root", () => {
  const wide = createRoot(parseJson(`{"a":[${"0,".repeat(99)}0],"b":{"c":1}}`));
  expect([...expand(wide, 10)].map(({ key }) => key)).toEqual([null, "b"]);
  expect(expand(wide, 1).size).toBe(1);
});

it("survives a very deep document", () => {
  const deep = createRoot(parseJson(`${"[".repeat(500)}${"]".repeat(500)}`));
  expect(flatten(deep, expand(deep, Infinity))).toHaveLength(500);
});

it("searches keys and values, ignoring case", () => {
  expect(search(root, "LUIS").map(pathOf)).toEqual(['$.users[1]["first name"]']);
  expect(search(root, "age")).toHaveLength(2);
  expect(search(root, "null")).toHaveLength(1);
  expect(search(root, "")).toEqual([]);
});

it("makes the children once", () => {
  expect(childrenOf(root)).toBe(childrenOf(root));
});
