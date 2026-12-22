import assert from "node:assert/strict";
import test from "node:test";

import { Option } from "../dist/index.js";

test("Option constructors are structural ordinary data", () => {
  const present = Option.some(1);
  const absent = Option.none();

  assert.deepEqual(present, { some: true, value: 1 });
  assert.deepEqual(absent, { some: false });
  assert.equal(Object.isFrozen(present), false);
  assert.equal(Object.isFrozen(absent), false);
});

test("Option keeps Some(undefined) distinct from None", () => {
  assert.deepEqual(Option.some(undefined), {
    some: true,
    value: undefined,
  });
  assert.deepEqual(Option.fromUndefined(undefined), Option.none());
  assert.deepEqual(Option.fromUndefined(null), Option.some(null));
  assert.deepEqual(Option.fromNullable(null), Option.none());
  assert.deepEqual(Option.fromNullable(undefined), Option.none());
  assert.deepEqual(Option.fromNullable(0), Option.some(0));
  assert.deepEqual(Option.fromNullable(false), Option.some(false));
  assert.deepEqual(Option.fromNullable(""), Option.some(""));
});

test("Option algebra touches only the selected branch", () => {
  const present = Option.some(2);
  const absent = Option.none();

  assert.deepEqual(
    Option.map(present, (value) => value * 3),
    Option.some(6),
  );
  assert.strictEqual(
    Option.map(absent, () => assert.fail()),
    absent,
  );

  assert.deepEqual(
    Option.andThen(present, (value) => Option.some(String(value))),
    Option.some("2"),
  );
  assert.strictEqual(
    Option.andThen(absent, () => assert.fail()),
    absent,
  );

  assert.strictEqual(
    Option.orElse(present, () => Option.some(9)),
    present,
  );
  assert.deepEqual(
    Option.orElse(absent, () => Option.some(9)),
    Option.some(9),
  );

  assert.equal(
    Option.match(present, {
      some: (value) => value + 1,
      none: () => 0,
    }),
    3,
  );
  assert.equal(
    Option.match(absent, {
      some: () => 0,
      none: () => 4,
    }),
    4,
  );

  assert.equal(Option.unwrapOr(present, 7), 2);
  assert.equal(Option.unwrapOr(absent, 7), 7);
  assert.equal(
    Option.unwrapOrElse(present, () => 7),
    2,
  );
  assert.equal(
    Option.unwrapOrElse(absent, () => 7),
    7,
  );
});

test("Option filter, flatten, and all preserve their laws", () => {
  const present = Option.some(2);
  const absent = Option.none();

  assert.strictEqual(
    Option.filter(present, (value) => value > 0),
    present,
  );
  assert.deepEqual(
    Option.filter(present, (value) => value < 0),
    absent,
  );
  assert.strictEqual(
    Option.filter(absent, () => assert.fail()),
    absent,
  );

  assert.deepEqual(Option.flatten(Option.some(Option.some(1))), Option.some(1));
  assert.deepEqual(Option.flatten(Option.some(absent)), absent);
  assert.strictEqual(Option.flatten(absent), absent);

  assert.deepEqual(
    Option.all([Option.some(1), Option.some("two")]),
    Option.some([1, "two"]),
  );
  assert.deepEqual(Option.all([Option.some(1), absent, Option.some(3)]), absent);
  assert.deepEqual(Option.all([]), Option.some([]));

  const hostileOptions = [Option.some(1), Option.some(2)];
  hostileOptions[Symbol.iterator] = function* hostileIterator() {};
  assert.deepEqual(Option.all(hostileOptions), Option.some([1, 2]));
});

test("Option callbacks leave thrown exceptions abrupt", () => {
  const marker = new Error("option");

  assert.throws(
    () =>
      Option.map(Option.some(1), () => {
        throw marker;
      }),
    (caught) => caught === marker,
  );

  assert.throws(
    () =>
      Option.orElse(Option.none(), () => {
        throw marker;
      }),
    (caught) => caught === marker,
  );
});
