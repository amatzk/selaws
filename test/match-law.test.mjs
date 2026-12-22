import assert from "node:assert/strict";
import test from "node:test";

import { Option } from "../dist/option.js";
import { Result } from "../dist/result.js";
import { Validation } from "../dist/validation.js";
import { Variant } from "../dist/variant.js";

test("shared Match law selects one handler without supplying a receiver", () => {
  for (const [name, invoke, selectedKey, otherKey] of [
    ["Option", (arms) => Option.match(Option.some("option"), arms), "some", "none"],
    ["Option", (arms) => Option.match(Option.none, arms), "none", "some"],
    ["Result", (arms) => Result.match(Result.ok("result"), arms), "ok", "err"],
    ["Result", (arms) => Result.match(Result.err("result"), arms), "err", "ok"],
    [
      "Validation",
      (arms) => Validation.match(Validation.valid(1), arms),
      "valid",
      "invalid",
    ],
    [
      "Validation",
      (arms) => Validation.match(Validation.invalid(1), arms),
      "invalid",
      "valid",
    ],
  ]) {
    let receiver = "unset";
    let selectedCalls = 0;
    let unselectedReads = 0;
    const arms = {};

    Object.defineProperty(arms, selectedKey, {
      enumerable: true,
      value: function (...args) {
        receiver = this;
        selectedCalls += 1;
        return args[0];
      },
    });
    Object.defineProperty(arms, otherKey, {
      enumerable: true,
      get() {
        unselectedReads += 1;
        throw new Error(`${name} read an unselected handler`);
      },
    });

    assert.doesNotThrow(() => invoke(arms), name);
    assert.equal(selectedCalls, 1, name);
    assert.equal(unselectedReads, 0, name);
    assert.equal(receiver, undefined, name);
  }

  const Family = Variant.define(Symbol("MatchReceiver"), [
    ["selected", Variant.payload()],
    ["other", Variant.unit],
  ]);

  let receiver = "unset";
  let selectedCalls = 0;
  let unselectedReads = 0;
  const handlers = {};

  Object.defineProperty(handlers, "selected", {
    enumerable: true,
    value: function (value) {
      receiver = this;
      selectedCalls += 1;
      return value;
    },
  });
  Object.defineProperty(handlers, "other", {
    enumerable: true,
    get() {
      unselectedReads += 1;
      throw new Error("Variant read an unselected handler");
    },
  });

  assert.equal(Family.match(Family.make.selected("variant"), handlers), "variant");
  assert.equal(selectedCalls, 1);
  assert.equal(unselectedReads, 0);
  assert.equal(receiver, undefined);
});

test("Match accepts every handler object and value that its types accept", () => {
  const Family = Variant.structural([
    ["on", Variant.unit],
    ["set", Variant.payload()],
  ]);
  class Handlers {
    some(value) {
      return value;
    }
    get ok() {
      return (value) => value;
    }
    get valid() {
      return (value) => value;
    }
    set(value) {
      return value;
    }
    on() {
      return "on";
    }
  }
  const handlers = new Handlers();
  assert.equal(Option.match(Option.some(1), handlers), 1);
  assert.equal(Result.match(Result.ok(2), handlers), 2);
  assert.equal(Validation.match(Validation.valid(3), handlers), 3);
  assert.equal(Family.match(Family.make.set(4), handlers), 4);

  class On {
    get tag() {
      return "on";
    }
  }
  class SetTo {
    get tag() {
      return "set";
    }
    get value() {
      return 5;
    }
  }
  assert.equal(Family.match(new On(), handlers), "on");
  assert.equal(Family.match(new SetTo(), handlers), 5);
});

test("a handler that has its own call property is itself what Match calls", () => {
  const Family = Variant.structural([
    ["on", Variant.unit],
    ["set", Variant.payload()],
  ]);
  const handler = Object.assign((value) => value ?? "empty", { call: () => "wrong" });
  const arms = { some: handler, none: handler, ok: handler, err: handler };
  assert.equal(Option.match(Option.some(1), arms), 1);
  assert.equal(Option.match(Option.none, arms), "empty");
  assert.equal(Result.match(Result.ok(2), arms), 2);
  assert.equal(Result.match(Result.err(3), arms), 3);
  assert.equal(Validation.match(Validation.valid(4), { valid: handler }), 4);
  assert.deepEqual(Validation.match(Validation.invalid(5), { invalid: handler }), [5]);
  assert.equal(Family.match(Family.make.set(6), { set: handler }), 6);
  assert.equal(Family.match(Family.make.on(), { on: handler }), "empty");
});

test("Match reads one handler once and nothing else of the handler object", () => {
  const Family = Variant.structural([["value", Variant.payload()]]);
  for (const [invoke, selected] of [
    [(arms) => Option.match(Option.some(1), arms), "some"],
    [(arms) => Option.match(Option.none(), arms), "none"],
    [(arms) => Result.match(Result.ok(1), arms), "ok"],
    [(arms) => Result.match(Result.err(1), arms), "err"],
    [(arms) => Validation.match(Validation.valid(1), arms), "valid"],
    [(arms) => Validation.match(Validation.invalid(1), arms), "invalid"],
    [(arms) => Family.match(Family.make.value(1), arms), "value"],
  ]) {
    const seen = [];
    const trap = (name) => () => {
      throw new Error(name);
    };
    const handlers = new Proxy(
      {},
      {
        get(_target, key) {
          seen.push(key);
          return () => "selected";
        },
        getOwnPropertyDescriptor: trap("getOwnPropertyDescriptor"),
        has: trap("has"),
        ownKeys: trap("ownKeys"),
      },
    );
    assert.equal(invoke(handlers), "selected");
    assert.deepEqual(seen, [selected]);
    assert.throws(() => invoke({}), TypeError);
  }
});

test("shared Match law preserves owner-defined branch payload and arity", () => {
  let optionNoneArguments = -1;
  assert.equal(
    Option.match(Option.none(), {
      some: () => "some",
      none(...args) {
        optionNoneArguments = args.length;
        return "none";
      },
    }),
    "none",
  );
  assert.equal(optionNoneArguments, 0);

  const resultError = { code: "result" };
  let seenResultError;
  assert.equal(
    Result.match(Result.err(resultError), {
      ok: () => 0,
      err(error) {
        seenResultError = error;
        return 1;
      },
    }),
    1,
  );
  assert.strictEqual(seenResultError, resultError);

  const validation = Validation.invalid("first", "second");
  let seenIssues;
  assert.equal(
    Validation.match(validation, {
      valid: () => 0,
      invalid(issues) {
        seenIssues = issues;
        return issues.length;
      },
    }),
    2,
  );
  assert.strictEqual(seenIssues, validation.issues);

  const Family = Variant.define(Symbol("MatchPayload"), [
    ["unitCase", Variant.unit],
    ["payloadCase", Variant.payload()],
  ]);

  let unitArguments = -1;
  assert.equal(
    Family.match(Family.make.unitCase(), {
      unitCase(...args) {
        unitArguments = args.length;
        return "unit";
      },
      payloadCase: () => "payload",
    }),
    "unit",
  );
  assert.equal(unitArguments, 0);

  const payload = { value: 1 };
  let seenPayload;
  assert.equal(
    Family.match(Family.make.payloadCase(payload), {
      unitCase: () => 0,
      payloadCase(value) {
        seenPayload = value;
        return 1;
      },
    }),
    1,
  );
  assert.strictEqual(seenPayload, payload);
});

test("shared Match law preserves selected handler completion", async () => {
  const thrown = new Error("match boom");

  assert.throws(
    () =>
      Option.match(Option.some(1), {
        some() {
          throw thrown;
        },
        none: () => 0,
      }),
    (error) => error === thrown,
  );

  assert.throws(
    () =>
      Result.match(Result.ok(1), {
        ok() {
          throw thrown;
        },
        err: () => 0,
      }),
    (error) => error === thrown,
  );

  assert.throws(
    () =>
      Validation.match(Validation.valid(1), {
        valid() {
          throw thrown;
        },
        invalid: () => 0,
      }),
    (error) => error === thrown,
  );

  const Family = Variant.define(Symbol("MatchCompletion"), [
    ["value", Variant.payload()],
  ]);
  assert.throws(
    () =>
      Family.match(Family.make.value(1), {
        value() {
          throw thrown;
        },
      }),
    (error) => error === thrown,
  );

  const optionPromise = Promise.resolve("option");
  const resultPromise = Promise.resolve("result");
  const validationPromise = Promise.resolve("validation");
  const variantPromise = Promise.resolve("variant");

  assert.strictEqual(
    Option.match(Option.some(1), {
      some: () => optionPromise,
      none: () => Promise.resolve("none"),
    }),
    optionPromise,
  );
  assert.strictEqual(
    Result.match(Result.ok(1), {
      ok: () => resultPromise,
      err: () => Promise.resolve("err"),
    }),
    resultPromise,
  );
  assert.strictEqual(
    Validation.match(Validation.valid(1), {
      valid: () => validationPromise,
      invalid: () => Promise.resolve("invalid"),
    }),
    validationPromise,
  );
  assert.strictEqual(
    Family.match(Family.make.value(1), {
      value: () => variantPromise,
    }),
    variantPromise,
  );

  assert.deepEqual(
    await Promise.all([
      optionPromise,
      resultPromise,
      validationPromise,
      variantPromise,
    ]),
    ["option", "result", "validation", "variant"],
  );
});

test("receiver-neutral Match preserves explicit JavaScript binding", () => {
  const receiver = { marker: "bound" };
  function boundHandler(value) {
    assert.strictEqual(this, receiver);
    return value;
  }
  const selected = boundHandler.bind(receiver);

  assert.equal(
    Option.match(Option.some("option"), {
      some: selected,
      none: () => "none",
    }),
    "option",
  );
  assert.equal(
    Result.match(Result.ok("result"), {
      ok: selected,
      err: () => "err",
    }),
    "result",
  );
  assert.equal(
    Validation.match(Validation.valid("validation"), {
      valid: selected,
      invalid: () => "invalid",
    }),
    "validation",
  );

  const Family = Variant.define(Symbol("BoundMatch"), [["value", Variant.payload()]]);
  assert.equal(
    Family.match(Family.make.value("variant"), {
      value: selected,
    }),
    "variant",
  );
});

test("Match returns arbitrary thenables unchanged", () => {
  const thenable = {};
  const thenKey = ["th", "en"].join("");
  Object.defineProperty(thenable, thenKey, {
    value() {
      throw new Error("Match must not inspect or await thenables");
    },
  });

  assert.strictEqual(
    Option.match(Option.some(1), {
      some: () => thenable,
      none: () => null,
    }),
    thenable,
  );
  assert.strictEqual(
    Result.match(Result.ok(1), {
      ok: () => thenable,
      err: () => null,
    }),
    thenable,
  );
  assert.strictEqual(
    Validation.match(Validation.valid(1), {
      valid: () => thenable,
      invalid: () => null,
    }),
    thenable,
  );

  const Family = Variant.define(Symbol("ThenableMatch"), [
    ["value", Variant.payload()],
  ]);
  assert.strictEqual(
    Family.match(Family.make.value(1), {
      value: () => thenable,
    }),
    thenable,
  );
});

test("nullary and valid Match arms receive no handler carrier", () => {
  const seen = [];
  function probe() {
    seen.push(this);
    return 0;
  }
  Option.match(Option.none(), { some: probe, none: probe });
  Validation.match(Validation.valid(1), { valid: probe, invalid: probe });
  const F = Variant.structural([["u", Variant.unit]]);
  F.match(F.make.u(), { u: probe });
  assert.deepEqual(seen, [undefined, undefined, undefined]);
});
