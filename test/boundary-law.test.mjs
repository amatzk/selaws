import assert from "node:assert/strict";
import test from "node:test";

import {
  Option,
  Protocol,
  Result,
  Validation,
  Variant,
  Vocabulary,
} from "../dist/index.js";

test("declarations and their entries must be arrays of the declared length", () => {
  const ok = Validation.valid(1);
  const like = (items) => ({
    ...items,
    length: items.length,
    [Symbol.iterator]: () => items.values(),
  });
  for (const [define, entry] of [
    [Validation.struct, ["a", ok]],
    [Variant.structural, ["a", Variant.unit]],
    [Protocol.define, ["a", "go", "b"]],
  ]) {
    assert.doesNotThrow(() => define([entry]));
    assert.throws(() => define(like([entry])), TypeError);
    assert.throws(() => define([like(entry)]), TypeError);
    assert.throws(() => define([entry.slice(1)]), TypeError);
    assert.throws(() => define([[...entry, "extra"]]), TypeError);
    // A missing position reads as undefined, which no grammar admits.
    assert.throws(() => define(new Array(1)), TypeError);
    assert.throws(() => define([new Array(entry.length)]), TypeError);
  }
  assert.throws(() => Vocabulary.define(like(["a"])), TypeError);
  assert.throws(() => Vocabulary.define(new Array(1)), TypeError);
});

test("an Invalid stays Invalid in a collection, whatever its issues", () => {
  const forged = { valid: false, issues: [] };
  assert.deepEqual(Validation.all([Validation.valid(1), forged]), forged);
  assert.deepEqual(Validation.struct([["a", forged]]), forged);
});

test("collectors and struct return ordinary unfrozen data", () => {
  assert.equal(Object.isFrozen(Option.all([Option.some(1)]).value), false);
  assert.equal(Object.isFrozen(Result.all([Result.ok(1)]).value), false);
  assert.equal(Object.isFrozen(Validation.all([Validation.valid(1)]).value), false);
  const out = Validation.struct([["a", Validation.valid(1)]]).value;
  assert.deepEqual(Object.getOwnPropertyDescriptor(out, "a"), {
    configurable: true,
    enumerable: true,
    value: 1,
    writable: true,
  });
  assert.equal(Object.isFrozen(out), false);
});

test("collectors read positions by index rather than a replaceable iterator", () => {
  for (const [all, item] of [
    [Option.all, Option.some(1)],
    [Result.all, Result.ok(1)],
    [Validation.all, Validation.valid(1)],
  ]) {
    const input = [item];
    input[Symbol.iterator] = () => {
      throw new Error("iterator used");
    };
    input.keys = input[Symbol.iterator];
    assert.deepEqual(all(input).value, [1]);
  }
});
