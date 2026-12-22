import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

// Each owner keeps its own copy, because a consumer's declarations cannot name a
// private module. One law has one text, so the copies must not drift apart.
const carriers = ["option", "result", "validation"];
const copies = {
  AnyCallback: [...carriers, "variant"],
  CallbackReturn: carriers,
  ExpectedPath: carriers,
  Formed: ["identity", "evidence"],
  Held: carriers,
  NonCarrier: ["option", "result"],
  OverloadResult: carriers,
  Pending: carriers,
  Predicate: ["identity", "evidence"],
  Returns: carriers,
  Same: [...carriers, "variant"],
  UnionResult: [...carriers, "variant"],
  Unresolved: [...carriers, "variant"],
};

test("every owner's copy of a shared typing rule has the same text", async () => {
  const declaration = async (owner, name) => {
    const url = new URL(`../src/${owner}.ts`, import.meta.url);
    const blocks = (await readFile(url, "utf8")).split("\n\n");
    const start = new RegExp(`^(?:type|interface) ${name}\\b`, "m");
    const found = blocks.filter((block) => start.test(block));
    assert.equal(found.length, 1, `${owner} ${name}`);
    return found[0].slice(found[0].search(start)).trim();
  };
  for (const [name, owners] of Object.entries(copies)) {
    const [first, ...rest] = await Promise.all(
      owners.map((owner) => declaration(owner, name)),
    );
    for (const [index, text] of rest.entries()) {
      assert.equal(text, first, `${owners[index + 1]} ${name}`);
    }
  }
});
