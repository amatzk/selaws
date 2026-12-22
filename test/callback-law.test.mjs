import assert from "node:assert/strict";
import test from "node:test";

import { Evidence } from "../dist/evidence.js";
import { Identity } from "../dist/identity.js";
import { Option } from "../dist/option.js";
import { Result } from "../dist/result.js";
import { Validation } from "../dist/validation.js";

test("non-match callbacks across owners are invoked without a receiver", async () => {
  const receivers = [];
  function record(value) {
    receivers.push(this);
    return value;
  }

  assert.deepEqual(Result.map(Result.ok(1), record), Result.ok(1));
  assert.deepEqual(Result.mapError(Result.err("e"), record), Result.err("e"));
  assert.deepEqual(
    Result.andThen(Result.ok(1), function (value) {
      receivers.push(this);
      return Result.ok(value);
    }),
    Result.ok(1),
  );
  assert.deepEqual(
    Result.orElse(Result.err("e"), function (error) {
      receivers.push(this);
      return Result.ok(error);
    }),
    Result.ok("e"),
  );
  assert.equal(Result.unwrapOrElse(Result.err("e"), record), "e");
  assert.deepEqual(
    Result.fromOption(Option.none(), function () {
      receivers.push(this);
      return "none";
    }),
    Result.err("none"),
  );
  assert.deepEqual(
    Result.attempt(
      function () {
        receivers.push(this);
        throw new Error("x");
      },
      function (caught) {
        receivers.push(this);
        return caught.message;
      },
    ),
    Result.err("x"),
  );
  assert.deepEqual(
    await Result.attemptAsync(
      async function () {
        receivers.push(this);
        throw new Error("y");
      },
      function (caught) {
        receivers.push(this);
        return caught.message;
      },
    ),
    Result.err("y"),
  );

  assert.deepEqual(Option.map(Option.some(1), record), Option.some(1));
  assert.deepEqual(
    Option.andThen(Option.some(1), function (value) {
      receivers.push(this);
      return Option.some(value);
    }),
    Option.some(1),
  );
  assert.deepEqual(
    Option.orElse(Option.none(), function () {
      receivers.push(this);
      return Option.some(2);
    }),
    Option.some(2),
  );
  assert.deepEqual(
    Option.filter(Option.some(1), function () {
      receivers.push(this);
      return true;
    }),
    Option.some(1),
  );
  assert.equal(
    Option.unwrapOrElse(Option.none(), function () {
      receivers.push(this);
      return 3;
    }),
    3,
  );

  assert.deepEqual(Validation.map(Validation.valid(1), record), Validation.valid(1));
  assert.deepEqual(
    Validation.mapIssue(Validation.invalid("i"), record),
    Validation.invalid("i"),
  );
  assert.equal(
    Validation.unwrapOrElse(Validation.invalid("i"), function (issues) {
      receivers.push(this);
      return issues.length;
    }),
    1,
  );
  assert.deepEqual(
    Validation.fromOption(Option.none(), function () {
      receivers.push(this);
      return "missing";
    }),
    Validation.invalid("missing"),
  );

  const idSym = Symbol("CallbackLawId");
  const CheckedId = Identity.string(idSym, function () {
    receivers.push(this);
    return true;
  });
  assert.equal(CheckedId("a"), "a");

  const factSym = Symbol("CallbackLawFact");
  const CheckedFact = Evidence.string(factSym, function () {
    receivers.push(this);
    return true;
  });
  assert.equal(CheckedFact("a"), "a");

  assert.equal(receivers.length, 21);
  for (const receiver of receivers) {
    assert.equal(receiver, undefined);
  }
});

test("non-match callbacks preserve explicit JavaScript .bind()", () => {
  const ctx = { tag: "bound" };
  function readTag(value) {
    assert.strictEqual(this, ctx);
    return `${this.tag}:${value}`;
  }
  const bound = readTag.bind(ctx);

  assert.deepEqual(Result.map(Result.ok("r"), bound), Result.ok("bound:r"));
  assert.deepEqual(Option.map(Option.some("o"), bound), Option.some("bound:o"));
  assert.deepEqual(
    Validation.map(Validation.valid("v"), bound),
    Validation.valid("bound:v"),
  );
});
