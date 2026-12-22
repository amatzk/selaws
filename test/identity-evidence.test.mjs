import assert from "node:assert/strict";
import test from "node:test";

import { Evidence } from "../dist/evidence.js";
import { Identity } from "../dist/identity.js";

test("an open formation is total on its carrier and throws outside it", () => {
  const others = [1, 1n, true, Symbol("s"), {}, [], () => 1, null, undefined];

  for (const form of [
    Identity.string(Symbol("i")),
    Identity.shared.string("test/Id@1"),
    Evidence.string(Symbol("e"), true),
    Evidence.shared.string("test/Fact@1", true),
  ]) {
    assert.equal(form("value"), "value");

    for (const other of others) {
      assert.throws(() => form(other), {
        name: "TypeError",
        message: /value must be a string\.$/,
      });
    }
  }
});

test("a custom formation API composes a module-private open formation", () => {
  const establish = Evidence.string(Symbol("Verified"), true);
  const verify = async (value) =>
    (await Promise.resolve(value.length > 3)) ? establish(value) : undefined;

  return Promise.all([verify("long"), verify("no")]).then((results) =>
    assert.deepEqual(results, ["long", undefined]),
  );
});

test("local facade domains form accepted values without wrappers", () => {
  const revisionKey = Symbol("RevisionId");
  const RevisionId = Identity.number(revisionKey);

  assert.equal(RevisionId(42), 42);
  assert.equal(Object.hasOwn(RevisionId, "~selaws.identity.declaration"), false);
});

test("checked local facade domains return undefined when their predicate rejects", () => {
  const userIdKey = Symbol("UserId");
  const UserId = Identity.string(userIdKey, (value) => value.startsWith("user_"));

  assert.equal(UserId("user_1"), "user_1");
  assert.equal(UserId("order_1"), undefined);
  assert.equal(UserId(42), undefined);
});

test("only true accepts a value, not any truthy predicate result", () => {
  assert.equal(Identity.string(Symbol("id"), () => 1)("a"), undefined);
  assert.equal(Evidence.string(Symbol("fact"), () => 1)("a"), undefined);
});

test("local facade facts preserve representation and reject failed evidence", () => {
  const nonEmptyKey = Symbol("NonEmpty");
  const NonEmpty = Evidence.string(nonEmptyKey, (value) => value.length > 0);

  assert.equal(NonEmpty("value"), "value");
  assert.equal(NonEmpty(""), undefined);
  assert.equal(NonEmpty(42), undefined);
  assert.equal(Object.hasOwn(NonEmpty, "~selaws.evidence.declaration"), false);
});

test("shared facade contracts preserve transparent scalar representation", () => {
  const SharedUserId = Identity.shared.string("example.domain/UserId@1");
  const SharedNonEmpty = Evidence.shared.string(
    "example.fact/NonEmpty@1",
    (value) => value.length > 0,
  );

  const input = "user_1";
  assert.equal(SharedUserId(input), input);
  assert.equal(SharedNonEmpty(input), input);
});

test("local and shared factories reject the wrong runtime token kinds", () => {
  assert.throws(() => Identity.string("example.domain/UserId@1"), /symbol token/);
  assert.throws(() => Identity.shared.string(Symbol("UserId")), /string contract/);
  assert.throws(
    () => Evidence.string("example.fact/NonEmpty@1", () => true),
    /symbol token/,
  );
  assert.throws(
    () => Evidence.shared.string(Symbol("NonEmpty"), () => true),
    /string contract/,
  );
});

test("identity and evidence predicates are validated at declaration time", () => {
  const idKey = Symbol("Checked");
  const factKey = Symbol("Fact");

  // An absent predicate is an open declaration; a broken one never becomes open.
  assert.throws(
    () => Identity.string(idKey, undefined),
    /predicates must be functions/,
  );
  assert.throws(
    () => Identity.shared.string("test/Id@1", undefined),
    /predicates must be functions/,
  );
  assert.throws(() => Evidence.string(factKey), /predicates must be functions/);
  assert.throws(() => Evidence.string(factKey, false), /predicates must be functions/);

  assert.throws(
    () => Identity.string(idKey, "not-a-function"),
    /predicates must be functions/,
  );
  assert.throws(
    () => Identity.shared.string("example.domain/Checked@1", 1),
    /predicates must be functions/,
  );
  assert.throws(() => Evidence.string(factKey, null), /predicates must be functions/);
  assert.throws(
    () => Evidence.shared.string("example.fact/Fact@1", {}),
    /predicates must be functions/,
  );
});

test("every checked scalar factory accepts exactly its own carrier", () => {
  const samples = {
    string: "s",
    number: 1,
    bigint: 1n,
    boolean: true,
    symbol: Symbol("s"),
  };
  for (const [kind, sample] of Object.entries(samples)) {
    for (const form of [
      Identity[kind](Symbol("i"), () => true),
      Identity.shared[kind]("test/Id@1", () => true),
      Evidence[kind](Symbol("e"), () => true),
      Evidence.shared[kind]("test/Fact@1", () => true),
    ]) {
      for (const [other, value] of Object.entries(samples)) {
        assert.strictEqual(form(value), other === kind ? sample : undefined);
      }
    }
  }
});
