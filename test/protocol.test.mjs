import assert from "node:assert/strict";
import test from "node:test";

import { Protocol as RootProtocol } from "../dist/index.js";
import { define, Protocol } from "../dist/protocol.js";

test("root and focused Protocol facades share one owner", () => {
  assert.strictEqual(RootProtocol, Protocol);
  assert.strictEqual(Protocol.define, define);
});

test("allows exactly declared labeled transitions", () => {
  const protocol = define([
    ["pending", "pay", "paid"],
    ["pending", "cancel", "cancelled"],
    ["paid", "ship", "shipped"],
  ]);

  assert.equal(protocol.allows("pending", "pay", "paid"), true);
  assert.equal(protocol.allows("pending", "cancel", "cancelled"), true);
  assert.equal(protocol.allows("paid", "ship", "shipped"), true);
  assert.equal(protocol.allows("pending", "ship", "shipped"), false);
  assert.equal(protocol.allows("pending", "pay", "cancelled"), false);
});

test("transition labels preserve distinct meanings between the same state pair", () => {
  const protocol = define([
    ["ready", "retry", "ready"],
    ["ready", "refresh", "ready"],
  ]);

  assert.equal(protocol.allows("ready", "retry", "ready"), true);
  assert.equal(protocol.allows("ready", "refresh", "ready"), true);
  assert.equal(protocol.allows("ready", "missing", "ready"), false);
});

test("definition snapshots transition input", () => {
  const transitions = [["a", "go", "b"]];
  const protocol = define(transitions);

  transitions[0][2] = "c";
  transitions.push(["b", "go", "c"]);

  assert.equal(protocol.allows("a", "go", "b"), true);
  assert.equal(protocol.allows("a", "go", "c"), false);
  assert.equal(protocol.allows("b", "go", "c"), false);
});

test("a repeated triple is a declaration error under SameValueZero", () => {
  assert.throws(
    () =>
      define([
        ["a", "go", "b"],
        ["a", "go", "b"],
      ]),
    /unique/,
  );
  assert.throws(
    () =>
      define([
        [0, "go", "b"],
        [-0, "go", "b"],
      ]),
    /unique/,
  );
});

test("definition uses array positions rather than a replaceable iterator", () => {
  const transitions = [
    ["a", "go", "b"],
    ["b", "go", "c"],
  ];
  transitions[Symbol.iterator] = function* hostileIterator() {
    yield transitions[0];
  };

  transitions[1][Symbol.iterator] = function* hostileTripleIterator() {
    yield "forged";
    yield "forged";
    yield "forged";
  };

  const protocol = define(transitions);

  assert.equal(protocol.allows("a", "go", "b"), true);
  assert.equal(protocol.allows("b", "go", "c"), true);
  assert.equal(protocol.allows("forged", "forged", "forged"), false);
});

test("the relation does not impose determinism", () => {
  const protocol = define([
    ["a", "go", "b"],
    ["a", "go", "c"],
  ]);

  assert.equal(protocol.allows("a", "go", "b"), true);
  assert.equal(protocol.allows("a", "go", "c"), true);
});

test("SameValueZero applies to state and label identity", () => {
  const protocol = define([[Number.NaN, Number.NaN, "observed"]]);

  assert.equal(protocol.allows(Number.NaN, Number.NaN, "observed"), true);
});

test("membership matches the declared relation across scalar identifier kinds", () => {
  const transitions = [
    ["a", "go", "b"],
    [1, true, 2],
    [Number.NaN, Number.NaN, "nan"],
    [-0, "zero", 0],
  ];
  const protocol = define(transitions);
  const states = ["a", "b", 1, 2, Number.NaN, "nan", -0, 0];
  const labels = ["go", true, Number.NaN, "zero"];

  const sameValueZero = (left, right) =>
    left === right || (Number.isNaN(left) && Number.isNaN(right));

  for (const from of states) {
    for (const label of labels) {
      const expectedTargets = new Set(
        transitions
          .filter(([f, l]) => sameValueZero(f, from) && sameValueZero(l, label))
          .map(([, , to]) => to),
      );
      assert.deepEqual(new Set(protocol.targets(from, label)), expectedTargets);
      for (const to of states) {
        const expected = transitions.some(
          ([declaredFrom, declaredLabel, declaredTo]) =>
            sameValueZero(declaredFrom, from) &&
            sameValueZero(declaredLabel, label) &&
            sameValueZero(declaredTo, to),
        );

        assert.equal(protocol.allows(from, label, to), expected);
      }
    }
  }
});

test("runtime JavaScript callers must provide an array of exact triples", () => {
  assert.throws(() => define(null), /declarations must be arrays/);
  assert.throws(() => define([["a", "b"]]), /triples/);
  assert.throws(() => define([["a", "go", "b", "extra"]]), /triples/);
});

test("runtime JavaScript callers cannot declare aggregate identifiers", () => {
  assert.throws(() => define([[{}, "go", "next"]]), /must be strings/);
  assert.throws(() => define([["current", {}, "next"]]), /must be strings/);
  assert.throws(() => define([[Symbol("s"), "go", "next"]]), /must be strings/);
  assert.throws(() => define([["current", "go", {}]]), /must be strings/);
});

test("projections are frozen, deduplicated snapshots of the same relation", () => {
  const entries = [
    ["a", "go", "b"],
    ["a", "go", "c"],
    ["c", "stop", "c"],
  ];
  const p = define(entries);
  entries[0][2] = "changed";
  assert.deepEqual(p.states.values, ["a", "b", "c"]);
  assert.deepEqual(p.labels.values, ["go", "stop"]);
  assert.deepEqual(p.targets("a", "go"), ["b", "c"]);
  assert.deepEqual(p.targets("b", "go"), []);
  assert.deepEqual(p.targets("missing", "go"), []);
  assert.throws(() => p.states.values.push("bad"), TypeError);
  assert.throws(() => p.labels.values.pop(), TypeError);
  assert.throws(() => p.targets("a", "go").pop(), TypeError);
  assert.equal(p.allows("a", "go", "b"), true);
  assert.deepEqual(define([]).states.values, []);
  assert.deepEqual(define([]).labels.values, []);
  const numeric = define([[NaN, -0, -0]]);
  assert.deepEqual(numeric.states.values, [NaN, 0]);
  assert.deepEqual(numeric.labels.values, [0]);
  assert.deepEqual(numeric.targets(NaN, 0), [0]);
});

test("Protocol projections are frozen and canonical for negative zero", () => {
  const relation = Protocol.define([[-0, "go", 1]]);
  assert.equal(Object.isFrozen(relation), true);
  assert.equal(Object.isFrozen(relation.targets(1, "go")), true);
  assert.equal(Object.is(relation.states.values[0], 0), true);
});

test("states and labels are vocabularies of the same relation", () => {
  const relation = Protocol.define([
    ["draft", "submit", "review"],
    [Number.NaN, 0, "review"],
  ]);
  assert.equal(relation.states.has("review"), true);
  assert.equal(relation.states.has(Number.NaN), true);
  assert.equal(relation.states.has("submit"), false);
  assert.equal(relation.states.has({}), false);
  assert.equal(relation.labels.has("submit"), true);
  assert.equal(relation.labels.has(-0), true);
  assert.equal(relation.labels.has("draft"), false);
  assert.equal(Object.isFrozen(relation.states), true);
  assert.equal(Object.isFrozen(relation.labels), true);
});
