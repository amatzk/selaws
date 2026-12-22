import assert from "node:assert/strict";
import test from "node:test";

import { Variant as RootVariant } from "../dist/index.js";
import { define, payload, shared, unit, Variant } from "../dist/variant.js";

test("root and focused facades share the Variant owner", () => {
  assert.strictEqual(RootVariant, Variant);
  assert.strictEqual(Variant.define, define);
  assert.strictEqual(Variant.payload, payload);
  assert.strictEqual(Variant.shared, shared);
  assert.strictEqual(Variant.unit, unit);
  assert.deepEqual(Object.keys(unit), []);
  assert.deepEqual(Object.keys(payload()), []);

  const Family = define(Symbol("ProjectionSurface"), [["ready", unit]]);
  assert.equal(Object.hasOwn(Family, "~selaws.variant.family"), false);
});

test("local and shared family APIs validate token kind", () => {
  assert.throws(
    () => define("example.variant/Message@1", [["ready", unit]]),
    /symbol token/,
  );
  assert.throws(() => shared(Symbol("Message"), [["ready", unit]]), /string contract/);

  const SharedA = shared("example.variant/Message@1", [["ready", unit]]);
  const SharedB = shared("example.variant/Message@1", [["ready", unit]]);
  assert.deepEqual(SharedA.make.ready(), SharedB.make.ready());
});

test("constructors preserve transparent tagged-data representation", () => {
  const Message = define(Symbol("Message"), [
    ["quit", unit],
    ["write", payload()],
    ["explicitUndefined", payload()],
  ]);

  assert.deepEqual(Message.make.quit(), { tag: "quit" });
  assert.deepEqual(Message.make.write("hello"), {
    tag: "write",
    value: "hello",
  });
  assert.deepEqual(Message.make.explicitUndefined(undefined), {
    tag: "explicitUndefined",
    value: undefined,
  });
});

test("match invokes exactly the declared case handler with declared arity", () => {
  const Message = define(Symbol("Message"), [
    ["quit", unit],
    ["write", payload()],
  ]);

  let quitCalls = 0;
  let writeCalls = 0;
  let quitArguments = -1;
  let writeArguments = -1;

  const quitResult = Message.match(Message.make.quit(), {
    quit(...args) {
      quitCalls += 1;
      quitArguments = args.length;
      return "quit";
    },
    write(value, ...rest) {
      writeCalls += 1;
      writeArguments = 1 + rest.length;
      return value;
    },
  });

  assert.equal(quitResult, "quit");
  assert.equal(quitCalls, 1);
  assert.equal(writeCalls, 0);
  assert.equal(quitArguments, 0);

  const writeResult = Message.match(Message.make.write("hello"), {
    quit() {
      quitCalls += 1;
      return "quit";
    },
    write(value, ...rest) {
      writeCalls += 1;
      writeArguments = 1 + rest.length;
      return value;
    },
  });

  assert.equal(writeResult, "hello");
  assert.equal(quitCalls, 1);
  assert.equal(writeCalls, 1);
  assert.equal(writeArguments, 1);
});

test("definition snapshots case entries and ignores later declaration mutation", () => {
  const cases = [
    ["first", unit],
    ["second", payload()],
  ];
  const Family = define(Symbol("Snapshot"), cases);

  cases[0][1] = payload();
  cases[1][0] = "renamed";
  cases.push(["third", unit]);

  assert.deepEqual(Family.make.first(), { tag: "first" });
  assert.deepEqual(Family.make.second(2), { tag: "second", value: 2 });
  assert.equal("renamed" in Family.make, false);
  assert.equal("third" in Family.make, false);
});

test("family and constructor namespace are immutable", () => {
  const Family = define(Symbol("Frozen"), [["ready", unit]]);

  assert.equal(Object.isFrozen(Family), true);
  assert.equal(Object.isFrozen(Family.make), true);
  assert.throws(() => {
    Family.make.ready = () => ({ tag: "wrong" });
  }, TypeError);
});

test("hostile but legal case names do not collide with family operations", () => {
  const Family = define(Symbol("Names"), [
    ["__proto__", unit],
    ["constructor", unit],
    ["make", unit],
    ["match", unit],
  ]);

  const protoConstructor = Reflect.get(Family.make, "__proto__");
  assert.equal(typeof protoConstructor, "function");
  assert.deepEqual(protoConstructor(), { tag: "__proto__" });
  assert.deepEqual(Family.make.constructor(), { tag: "constructor" });
  assert.deepEqual(Family.make.make(), { tag: "make" });
  assert.deepEqual(Family.make.match(), { tag: "match" });
});

test("definition rejects malformed, duplicate, non-string, and forged case entries", () => {
  assert.throws(() => define(Symbol("Null"), null), /arrays/);
  assert.throws(() => define(Symbol("Object"), {}), /arrays/);
  assert.throws(() => define(Symbol("MissingSpec"), [["ready"]]), /pairs/);
  assert.throws(
    () => define(Symbol("ExtraField"), [["ready", unit, "extra"]]),
    /pairs/,
  );
  assert.throws(() => define(Symbol("Sparse"), new Array(1)), /pairs/);

  assert.throws(
    () =>
      define(Symbol("SymbolCase"), [
        [Symbol("hidden"), unit],
        ["ready", unit],
      ]),
    /case names must be strings/,
  );

  assert.throws(
    () =>
      define(Symbol("Duplicate"), [
        ["ready", unit],
        ["ready", payload()],
      ]),
    /must be unique/,
  );

  assert.throws(
    () => define(Symbol("Forged"), [["ready", {}]]),
    /Variant\.unit or Variant\.payload/,
  );
});

test("match rejects an undeclared tag and a missing handler", () => {
  const Family = define(Symbol("Family"), [
    ["ready", unit],
    ["value", payload()],
  ]);
  const handlers = { ready: () => 1, value: () => 2 };

  for (const tag of ["missing", "toString", "__proto__", undefined, 0]) {
    assert.throws(() => Family.match({ tag }, handlers), /undeclared case tag/);
  }
  assert.throws(() => Family.match("ready", handlers), /undeclared case tag/);
  assert.throws(() => Family.match(null, handlers), TypeError);
  assert.throws(() => Family.match(Family.make.ready(), { value: () => 2 }), TypeError);
});

test("a case named __proto__ is matched by either literal form", () => {
  const ProtoCase = define(Symbol("ProtoCase"), [
    ["__proto__", unit],
    ["ready", unit],
  ]);
  const value = Reflect.get(ProtoCase.make, "__proto__")();
  const ready = () => "ready";

  assert.deepEqual(Object.keys(ProtoCase.make), ["__proto__", "ready"]);
  assert.equal(ProtoCase.match(value, { __proto__: () => "plain", ready }), "plain");
  assert.equal(
    ProtoCase.match(value, { ["__proto__"]: () => "computed", ready }),
    "computed",
  );
});

test("match uses the declaration snapshot rather than value extra properties", () => {
  const Family = define(Symbol("Extra"), [
    ["unitCase", unit],
    ["payloadCase", payload()],
  ]);

  const unitWithExtraValue = {
    ...Family.make.unitCase(),
    value: "not-a-payload",
  };

  let argumentsSeen = -1;
  Family.match(unitWithExtraValue, {
    unitCase(...args) {
      argumentsSeen = args.length;
    },
    payloadCase() {},
  });

  assert.equal(argumentsSeen, 0);
});

test("handler throws and async returns keep native JavaScript completion", async () => {
  const Family = define(Symbol("Completion"), [
    ["unitCase", unit],
    ["payloadCase", payload()],
  ]);

  const thrown = new Error("boom");
  assert.throws(
    () =>
      Family.match(Family.make.unitCase(), {
        unitCase() {
          throw thrown;
        },
        payloadCase() {},
      }),
    (error) => error === thrown,
  );

  const promise = Family.match(Family.make.payloadCase(1), {
    unitCase: async () => 0,
    payloadCase: async (value) => value + 1,
  });
  assert.equal(await promise, 2);
});

test("tags project the exact case universe without exposing mutable declaration data", () => {
  const entries = [
    ["__proto__", Variant.unit],
    ["write", Variant.payload()],
  ];
  const family = Variant.define(Symbol("Tags"), entries);
  entries[0][0] = "changed";
  assert.deepEqual(family.tags.values, ["__proto__", "write"]);
  assert.throws(() => family.tags.values.pop(), TypeError);
  assert.deepEqual(Variant.define(Symbol("Empty"), []).tags.values, []);
});

test("structural family explicitly accepts ordinary tagged values under the same Match law", () => {
  const S = Variant.structural([
    ["none", Variant.unit],
    ["some", Variant.payload()],
  ]);
  assert.deepEqual(S.tags.values, ["none", "some"]);
  assert.deepEqual(S.make.some(4), { tag: "some", value: 4 });
  assert.equal(
    S.match({ tag: "some", value: 4 }, { none: () => 0, some: (value) => value }),
    4,
  );
  assert.throws(
    () => S.match({ tag: "unknown" }, { none: () => 0, some: (value) => value }),
    /undeclared/,
  );
  assert.throws(
    () =>
      Variant.structural([
        ["a", Variant.unit],
        ["a", Variant.unit],
      ]),
    /unique/,
  );
});

test("constructor namespace has ordinary Object methods but only declared own case keys", () => {
  const Family = Variant.structural([["ready", unit]]);
  assert.equal(Family.make.toString(), "[object Object]");
  assert.strictEqual(Family.make.valueOf(), Family.make);
  assert.equal(Object.hasOwn(Family.make, "toString"), false);
  assert.deepEqual(Object.keys(Family.make), ["ready"]);
  assert.equal(Object.isFrozen(Family.make), true);
  const Names = Variant.structural([
    ["toString", unit],
    ["valueOf", unit],
    ["hasOwnProperty", payload()],
  ]);
  assert.deepEqual(Names.make.toString(), { tag: "toString" });
  assert.deepEqual(Names.make.valueOf(), { tag: "valueOf" });
  assert.equal(
    Names.match(Reflect.get(Names.make, "hasOwnProperty")("x"), {
      toString: () => 1,
      valueOf: () => 2,
      hasOwnProperty: (key) => key.length,
    }),
    1,
  );
});

test("Variant declaration markers are stable across package copies", async () => {
  const copy = await import("../dist/variant.js?copy");
  const F = Variant.structural([
    ["u", copy.unit],
    ["p", copy.payload()],
  ]);
  assert.deepEqual(F.tags.values, ["u", "p"]);
});

test("tags are a vocabulary of the declared case names", () => {
  const family = Variant.define(Symbol("Tags"), [
    ["none", Variant.unit],
    ["some", Variant.payload()],
  ]);
  assert.equal(family.tags.has("some"), true);
  assert.equal(family.tags.has("toString"), false);
  assert.equal(family.tags.has(undefined), false);
  assert.equal(Object.isFrozen(family.tags), true);
});
