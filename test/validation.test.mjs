import assert from "node:assert/strict";
import test from "node:test";

import { Option, Result, Validation } from "../dist/index.js";
import { err, ok } from "../dist/result.js";

test("Validation constructors keep Invalid non-empty structural data", () => {
  const success = Validation.valid(1);
  const failure = Validation.invalid("first", "second");

  assert.deepEqual(success, { valid: true, value: 1 });
  assert.deepEqual(failure, {
    issues: ["first", "second"],
    valid: false,
  });
  assert.equal(Object.isFrozen(success), false);
  assert.equal(Object.isFrozen(failure), false);
  assert.equal(Object.isFrozen(failure.issues), false);

  assert.throws(
    () => Validation.invalid(),
    (caught) =>
      caught instanceof TypeError &&
      caught.message === "Validation.invalid() expects at least one issue.",
  );
});

test("Validation maps values and each issue without changing issue order", () => {
  const success = Validation.valid(2);
  const failure = Validation.invalid("a", "bb");

  assert.deepEqual(
    Validation.map(success, (value) => value * 3),
    Validation.valid(6),
  );
  assert.strictEqual(
    Validation.map(failure, () => assert.fail()),
    failure,
  );

  assert.strictEqual(
    Validation.mapIssue(success, () => assert.fail()),
    success,
  );

  const visited = [];
  assert.deepEqual(
    Validation.mapIssue(failure, (issue) => {
      visited.push(issue);
      return issue.length;
    }),
    Validation.invalid(1, 2),
  );
  assert.deepEqual(visited, ["a", "bb"]);

  const hostileFailure = Validation.invalid("a", "b");
  hostileFailure.issues[Symbol.iterator] = function* hostileIterator() {};
  assert.deepEqual(
    Validation.mapIssue(hostileFailure, (issue) => issue.toUpperCase()),
    Validation.invalid("A", "B"),
  );

  assert.deepEqual(
    Validation.mapIssue(Validation.invalid("10", "10", "10"), parseInt),
    Validation.invalid(10, 10, 10),
  );

  assert.equal(
    Validation.match(success, {
      valid: (value) => value + 1,
      invalid: () => 0,
    }),
    3,
  );
  assert.equal(
    Validation.match(failure, {
      valid: () => 0,
      invalid: (issues) => issues.join(","),
    }),
    "a,bb",
  );
});

test("Validation all accumulates every issue in deterministic input order", () => {
  const result = Validation.all([
    Validation.invalid("a1", "a2"),
    Validation.valid(2),
    Validation.invalid("b1"),
    Validation.invalid("c1", "c2"),
  ]);

  assert.deepEqual(result, Validation.invalid("a1", "a2", "b1", "c1", "c2"));
  assert.deepEqual(
    Validation.all([Validation.valid(1), Validation.valid("two")]),
    Validation.valid([1, "two"]),
  );
  assert.deepEqual(Validation.all([]), Validation.valid([]));

  const hostileIssue = Validation.invalid("first", "second");
  hostileIssue.issues[Symbol.iterator] = function* hostileIssueIterator() {};
  const hostileValidations = [hostileIssue, Validation.valid(1)];
  hostileValidations[Symbol.iterator] = function* hostileOuterIterator() {};
  assert.deepEqual(
    Validation.all(hostileValidations),
    Validation.invalid("first", "second"),
  );
});

test("Validation struct preserves exact entry keys and order", () => {
  assert.deepEqual(
    Validation.struct([
      ["name", Validation.valid("alice")],
      ["age", Validation.valid(20)],
    ]),
    Validation.valid({ name: "alice", age: 20 }),
  );

  assert.deepEqual(
    Validation.struct([
      ["name", Validation.invalid("name-empty")],
      ["age", Validation.invalid("age-small", "age-range")],
      ["city", Validation.valid("Tokyo")],
    ]),
    Validation.invalid("name-empty", "age-small", "age-range"),
  );

  assert.throws(
    () => Validation.struct([[Symbol("key"), Validation.valid(42)]]),
    /keys must be strings/,
  );

  const protoResult = Validation.struct([["__proto__", Validation.valid("literal")]]);
  assert.equal(protoResult.valid, true);
  assert.equal(Object.hasOwn(protoResult.value, "__proto__"), true);
  assert.equal(Reflect.get(protoResult.value, "__proto__"), "literal");

  assert.throws(() => Validation.struct(null), /array of entries/);
  assert.throws(
    () => Validation.struct({ value: Validation.valid(1) }),
    /array of entries/,
  );
  assert.throws(() => Validation.struct([["missing"]]), /\[key, Validation\] pairs/);
  assert.throws(
    () => Validation.struct([["extra", Validation.valid(1), "field"]]),
    /\[key, Validation\] pairs/,
  );
  assert.throws(
    () => Validation.struct([[1, Validation.valid(1)]]),
    /keys must be strings/,
  );
  assert.throws(
    () =>
      Validation.struct([
        ["same", Validation.valid(1)],
        ["same", Validation.valid(2)],
      ]),
    /keys must be unique/,
  );

  const hostileIssues = ["iterated"];
  hostileIssues[Symbol.iterator] = function* hostileIterator() {};
  assert.deepEqual(
    Validation.struct([
      [
        "hostile",
        {
          issues: hostileIssues,
          valid: false,
        },
      ],
    ]),
    Validation.invalid("iterated"),
  );

  const entries = [
    ["first", Validation.invalid("first")],
    ["second", Validation.invalid("second")],
  ];
  entries[Symbol.iterator] = function* hostileIterator() {};
  assert.deepEqual(Validation.struct(entries), Validation.invalid("first", "second"));

  const pollutedKey = "__selaws_validation_struct_test__";
  let inheritedSetterCalls = 0;
  Object.defineProperty(Object.prototype, pollutedKey, {
    configurable: true,
    set() {
      inheritedSetterCalls += 1;
    },
  });
  let pollutionIndependent;
  try {
    pollutionIndependent = Validation.struct([[pollutedKey, Validation.valid(1)]]);
  } finally {
    delete Object.prototype[pollutedKey];
  }
  assert.equal(inheritedSetterCalls, 0);
  assert.deepEqual(pollutionIndependent, Validation.valid({ [pollutedKey]: 1 }));

  assert.deepEqual(Validation.struct([]), Validation.valid({}));
});

test("Validation handles large issue collections without argument spreading", () => {
  const issues = Array.from({ length: 200_000 }, (_, index) => index);
  const failure = {
    issues: issues,
    valid: false,
  };

  const mapped = Validation.mapIssue(failure, (issue) => issue + 1);
  assert.equal(mapped.valid, false);
  assert.equal(mapped.issues.length, issues.length);
  assert.equal(mapped.issues[0], 1);
  assert.equal(mapped.issues.at(-1), issues.length);

  const combined = Validation.all([failure]);
  assert.equal(combined.valid, false);
  assert.equal(combined.issues.length, issues.length);
  assert.equal(combined.issues.at(-1), issues.at(-1));

  const record = Validation.struct([["field", failure]]);
  assert.equal(record.valid, false);
  assert.equal(record.issues.length, issues.length);
  assert.equal(record.issues.at(-1), issues.at(-1));
});

test("Validation fallback exposes the whole issue group", () => {
  const failure = Validation.invalid("a", "b");

  assert.equal(Validation.unwrapOr(Validation.valid(2), 9), 2);
  assert.equal(Validation.unwrapOr(failure, 9), 9);
  assert.equal(
    Validation.unwrapOrElse(Validation.valid(2), () => assert.fail()),
    2,
  );
  assert.equal(
    Validation.unwrapOrElse(failure, (issues) => issues.length),
    2,
  );
});

test("Option, Validation, and Result conversions are explicit and lazy", () => {
  let calls = 0;
  const onNone = () => {
    calls += 1;
    return "missing";
  };

  assert.deepEqual(Result.fromOption(Option.some(1), onNone), ok(1));
  assert.equal(calls, 0);
  assert.deepEqual(Result.fromOption(Option.none(), onNone), err("missing"));
  assert.equal(calls, 1);

  assert.deepEqual(Validation.fromOption(Option.some(1), onNone), Validation.valid(1));
  assert.equal(calls, 1);
  assert.deepEqual(
    Validation.fromOption(Option.none(), onNone),
    Validation.invalid("missing"),
  );
  assert.equal(calls, 2);

  assert.deepEqual(Validation.fromResult(ok(1)), Validation.valid(1));
  assert.deepEqual(Validation.fromResult(err("bad")), Validation.invalid("bad"));

  const invalid = Validation.invalid("first", "second");
  const converted = Result.fromValidation(invalid);
  assert.equal(converted.ok, false);
  assert.strictEqual(converted.error, invalid.issues);

  assert.deepEqual(
    Validation.fromResult(err(["a", "b"])),
    Validation.invalid(["a", "b"]),
  );
});

test("Validation and conversion callbacks leave thrown exceptions abrupt", () => {
  const marker = new Error("validation");

  assert.throws(
    () =>
      Validation.mapIssue(Validation.invalid("bad"), () => {
        throw marker;
      }),
    (caught) => caught === marker,
  );

  assert.throws(
    () =>
      Validation.fromOption(Option.none(), () => {
        throw marker;
      }),
    (caught) => caught === marker,
  );

  assert.throws(
    () =>
      Result.fromOption(Option.none(), () => {
        throw marker;
      }),
    (caught) => caught === marker,
  );
});

test("struct reads each Validation branch field exactly once", () => {
  const reads = { valid: 0, value: 0 };
  const carrier = {
    get valid() {
      reads.valid += 1;
      return true;
    },
    get value() {
      reads.value += 1;
      return 1;
    },
  };
  assert.deepEqual(Validation.struct([["a", carrier]]), Validation.valid({ a: 1 }));
  assert.deepEqual(reads, { valid: 1, value: 1 });
});

test("accumulation keeps array-valued issues as single issues", () => {
  const bad = Validation.invalid(["a", "b"]);
  assert.deepEqual(Validation.struct([["k", bad]]).issues, [["a", "b"]]);
  assert.deepEqual(Validation.all([bad]).issues, [["a", "b"]]);
});

test("issue operations read every position and return ordinary arrays", () => {
  const sparse = ["a"];
  sparse[2] = "c";
  const gap = { valid: false, issues: sparse };
  assert.deepEqual(Validation.all([gap]).issues, ["a", undefined, "c"]);
  assert.deepEqual(Validation.mapIssue(gap, (issue) => issue ?? "none").issues, [
    "a",
    "none",
    "c",
  ]);

  class Issues extends Array {}
  const own = { valid: false, issues: Issues.of("a", "b") };
  const mapped = Validation.mapIssue(own, (issue) => issue.toUpperCase()).issues;
  assert.equal(Object.getPrototypeOf(mapped), Array.prototype);
  assert.deepEqual(mapped, ["A", "B"]);
});
