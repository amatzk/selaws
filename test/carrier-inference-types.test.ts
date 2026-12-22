import { Option } from "../src/option.js";
import { Result } from "../src/result.js";
import { Validation } from "../src/validation.js";
import type { Assert, Equal, Untyped } from "./_type-assert.js";

// A wrapper generic in the payload may declare any type its callback returns ------

export const mapPayload = <T>(option: Option<T>): Option<Exclude<T, null>> =>
  Option.map(option, (value) => value as Exclude<T, null>);
export const chainPayload = <T>(option: Option<T>): Option<Exclude<T, null>> =>
  Option.andThen(option, (value) => Option.some(value as Exclude<T, null>));
export const mapAwaited = <T>(result: Result<T, string>): Result<Awaited<T>, string> =>
  Result.map(result, (value) => value as Awaited<T>);
export const mapFailure = <T>(
  result: Result<string, T>,
): Result<string, Exclude<T, null>> =>
  Result.mapError(result, (error) => error as Exclude<T, null>);
export const matchPayload = <T>(result: Result<T, string>): Exclude<T, null> | 0 =>
  Result.match(result, {
    ok: (value) => value as Exclude<T, null>,
    err: () => 0 as const,
  });
export const attemptPayload = <T>(error: T): Result<string, Exclude<T, null>> =>
  Result.attempt(
    () => "value",
    () => error as Exclude<T, null>,
  );
export const mapValid = <T>(
  validation: Validation<T, string>,
): Validation<Exclude<T, null>, string> =>
  Validation.map(validation, (value) => value as Exclude<T, null>);
export const mapIssue = <T>(
  validation: Validation<string, T>,
): Validation<string, Exclude<T, null>> =>
  Validation.mapIssue(validation, (issue) => issue as Exclude<T, null>);

// A wrapper generic in the carrier keeps the projections of that carrier ---------

export const keepValue = <R extends Result<unknown, unknown>>(
  result: R,
): Result<Result.Value<R>, "e"> => Result.mapError(result, () => "e" as const);
export const keepError = <R extends Result<unknown, unknown>>(
  result: R,
): Result<"v", Result.Error<R>> => Result.map(result, () => "v" as const);
export const keepSome = <O extends Option<unknown>>(
  option: O,
): Result<Option.Value<O>, "none"> => Result.fromOption(option, () => "none" as const);
export const keepFallback = <O extends Option<unknown>>(
  option: O,
): Option.Value<O> | "fallback" => Option.unwrapOr(option, "fallback" as const);
export const keepLazyFallback = <R extends Result<unknown, unknown>>(
  result: R,
): Result.Value<R> | "fallback" =>
  Result.unwrapOrElse(result, () => "fallback" as const);
export const keepAsValidation = <R extends Result<unknown, unknown>>(
  result: R,
): Validation<Result.Value<R>, Result.Error<R>> => Validation.fromResult(result);
export const keepAsResult = <V extends Validation<unknown, unknown>>(
  validation: V,
): Result<
  Validation.Value<V>,
  readonly [Validation.Issue<V>, ...Validation.Issue<V>[]]
> => Result.fromValidation(validation);

// An expected type gives literals their context and still rejects a mismatch -----

export const literalOption: Option<"a"> = Option.orElse(Option.some("a"), () =>
  Option.none(),
);
export const literalResult: Result<number, "e"> = Result.map(Result.err("e"), () => 1);
export const literalObject: Result<{ readonly k: "a" }, number> = Result.mapError(
  Result.ok({ k: "a" }),
  () => 1,
);
export const literalValidation: Validation<number, "i"> = Validation.map(
  Validation.invalid("i"),
  () => 1,
);

declare const text: Option<string>;
declare const parsed: Result<string, "e">;
declare const checked: Validation<string, "i">;
// @ts-expect-error the payload is string whatever the expected type says
export const wrongOption: Option<number> = Option.orElse(text, () => Option.none());
// @ts-expect-error the kept success is string
export const wrongResult: Result<number, 1> = Result.mapError(parsed, () => 1 as const);
// @ts-expect-error the kept issue is "i"
export const wrongValidation: Validation<1, "other"> = Validation.map(
  checked,
  () => 1 as const,
);

// flatten joins exactly one level, for unions of carriers and in every context ---

declare const nested: Option<Option<number>>;
declare const nestedUnion: Option<Option<number>> | Option<Option<string>>;
const flat = Option.flatten(nested);
type _Flat = Assert<Equal<typeof flat, Option<number>>>;
const flatUnion = Option.flatten(nestedUnion);
type _FlatUnion = Assert<Equal<typeof flatUnion, Option<number | string>>>;
const flatNone = Option.flatten(Option.none());
type _FlatNone = Assert<Equal<typeof flatNone, Option<never>>>;
export const flatLiteral: Option<"a"> = Option.flatten(Option.some(Option.some("a")));
export const flatGeneric = <T>(option: Option<Option<T>>): Option<T> =>
  Option.flatten(option);
export const flatPointFree: Option<Option<number>> = Option.map(
  Option.some(nested),
  Option.flatten,
);
declare const nestedText: Option<Option<string>>;
// @ts-expect-error flattening does not change the payload
export const wrongFlat: Option<number> = Option.flatten(nestedText);

declare const nestedResult: Result<Result<number, "inner">, "outer">;
const flatResult = Result.flatten(nestedResult);
type _FlatResult = Assert<Equal<typeof flatResult, Result<number, "inner" | "outer">>>;
declare const nestedResults:
  | Result<Result<number, "a">, "b">
  | Result<Result<string, "c">, "d">;
const flatResults = Result.flatten(nestedResults);
type _FlatResults = Assert<
  Equal<typeof flatResults, Result<number | string, "a" | "b" | "c" | "d">>
>;
export const flatResultGeneric = <T, E, F>(
  result: Result<Result<T, E>, F>,
): Result<T, E | F> => Result.flatten(result);
// @ts-expect-error both failure channels stay visible
export const wrongFlatResult: Result<number, "outer"> = Result.flatten(nestedResult);

// An unread inner layer is unknown; an expected type cannot name it.
declare const loaded: Untyped;
// @ts-expect-error the inner payload is unknown
export const claimedFlat: Option<string> = Option.flatten(Option.some(loaded));
// @ts-expect-error both inner payloads are unknown
export const claimedFlatResult: Result<string, string> = Result.flatten(
  Result.attempt(() => loaded, String),
);

// An overload that returns any makes every payload it may contribute unknown -----

declare const anyOverloadOption: {
  (value: number): Untyped;
  (value: unknown): Option<3>;
};
declare const anyOverloadResult: {
  (value: number): Untyped;
  (value: unknown): Result<3, "x">;
};
declare const number: Option<number>;
declare const numbers: Result<number, number>;
const chainedOption = Option.andThen(number, anyOverloadOption);
type _ChainedOption = Assert<Equal<typeof chainedOption, Option<unknown>>>;
const chainedResult = Result.andThen(numbers, anyOverloadResult);
type _ChainedResult = Assert<Equal<typeof chainedResult, Result<unknown, unknown>>>;
const recovered = Result.orElse(numbers, anyOverloadResult);
type _Recovered = Assert<Equal<typeof recovered, Result<unknown, unknown>>>;

// A member written as a plain literal counts like any other member --------------

const checkForm = (raw: string) =>
  raw === ""
    ? ({ valid: false, issues: ["empty"] } as const)
    : Validation.valid(raw.length);
const checkedForm = checkForm("abc");
const readLength = (raw: string) =>
  raw === "" ? ({ ok: false, error: "empty" } as const) : Result.ok(raw.length);
const readForm = readLength("abc");
const formOr = Validation.unwrapOr(checkedForm, null);
type _FormOr = Assert<Equal<typeof formOr, number | null>>;
const formOrElse = Validation.unwrapOrElse(checkedForm, (issues) => issues[0]);
type _FormOrElse = Assert<Equal<typeof formOrElse, number | "empty">>;
const formMap = Validation.map(checkedForm, (value) => value);
type _FormMap = Assert<Equal<typeof formMap, Validation<number, "empty">>>;
const formIssue = Validation.mapIssue(checkedForm, (issue) => issue);
type _FormIssue = Assert<Equal<typeof formIssue, Validation<number, "empty">>>;
const formMatch = Validation.match(checkedForm, {
  valid: (value) => value,
  invalid: (issues) => issues[0],
});
type _FormMatch = Assert<Equal<typeof formMatch, number | "empty">>;
const formResult = Result.fromValidation(checkedForm);
type _FormResult = Assert<Equal<Result.Value<typeof formResult>, number>>;
const readValidation = Validation.fromResult(readForm);
type _ReadValidation = Assert<
  Equal<typeof readValidation, Validation<number, "empty">>
>;
export const inlineError: Result<number, readonly ["i", ..."i"[]]> =
  Result.fromValidation(Validation.invalid("i"));
declare const textForm: Validation<string, never>;
Result.fromValidation<string, string, Validation<number, "a">>(
  // @ts-expect-error an explicit carrier type does not admit another carrier
  textForm,
);
Validation.unwrapOr<string, string, null, Validation<number, "a">>(
  // @ts-expect-error an explicit carrier type does not admit another carrier
  textForm,
  null,
);

// Overloads whose first and last signatures agree still contribute all of them --

declare const framed: {
  (value: "a"): number;
  (value: string): string;
  (value: string): number;
  (value: "a"): number;
};
const framedOption = Option.map(text, framed);
type _FramedOption = Assert<Equal<typeof framedOption, Option<string | number>>>;

// A callback that may return nothing is still a member of a union of callbacks.
declare const effectful: ((value: string) => string) | ((value: string) => void);
const effect = Option.map(text, effectful);
type _Effect = Assert<Equal<typeof effect, Option<ReturnType<typeof effectful>>>>;

// More than seven overloads contribute unknown, even when the visible ends agree.
declare const crowded: {
  (value: "a"): number;
  (value: string): string;
  (value: "b"): string;
  (value: "c"): string;
  (value: "d"): string;
  (value: "e"): string;
  (value: "f"): string;
  (value: "g"): string;
  (value: string): string;
};
const crowdedOption = Option.map(text, crowded);
type _CrowdedOption = Assert<Equal<typeof crowdedOption, Option<unknown>>>;

// NoInfer does not distribute over a union, yet no payload is lost behind it ------

declare const viaNoInfer: <Input, Output>(
  input: Input,
  use: (input: NoInfer<Input>) => Output,
) => Output;
declare const checkedNumber: Validation<number, "issue">;
declare const failable: Result<number, "error">;
const passedFlat = viaNoInfer(nestedResult, Result.flatten);
type _PassedFlat = Assert<Equal<typeof passedFlat, Result<number, "inner" | "outer">>>;
const passedResult = viaNoInfer(failable, Validation.fromResult);
type _PassedResult = Assert<Equal<typeof passedResult, Validation<number, "error">>>;
const passedValidation = viaNoInfer(checkedNumber, Result.fromValidation);
type _PassedValidation = Assert<
  Equal<typeof passedValidation, Result<number, readonly ["issue", ..."issue"[]]>>
>;
const passedAll = viaNoInfer([nested, nested] as const, Option.all);
type _PassedAll = Assert<
  Equal<typeof passedAll, Option<readonly [Option<number>, Option<number>]>>
>;

// An expected type gives a literal its context through a step and through nesting --

type Loaded =
  { readonly kind: "loaded"; readonly count: number } | { readonly kind: "empty" };
declare const counted: Result<number, { readonly message: string }>;
declare const sure: Result<number, never>;
export const beside: Result<{ kind: "x" }, unknown> = Result.andThen(counted, () =>
  Result.ok({ kind: "x" }),
);
export const besideValue: Result<unknown, { kind: "x" }> = Result.orElse(counted, () =>
  Result.err({ kind: "x" }),
);
export const nestedStep = (): Result<Loaded, string> =>
  Result.mapError(
    Result.andThen(counted, (count) =>
      Result.ok(count > 0 ? { kind: "loaded", count } : { kind: "empty" }),
    ),
    (error) => error.message,
  );
export const nestedDefault = (): Loaded =>
  Result.unwrapOrElse(
    Result.andThen(counted, (count) => Result.ok({ kind: "loaded", count })),
    () => ({ kind: "empty" }),
  );
export const nestedOption = (): Loaded =>
  Option.unwrapOrElse(
    Option.andThen(Option.some(1), (count) => Option.some({ kind: "loaded", count })),
    () => ({ kind: "empty" }),
  );
export const nestedOrElse = (): Option<Loaded> =>
  Option.filter(
    Option.orElse(Option.none(), () => Option.some({ kind: "empty" })),
    () => true,
  );

// Two operations deep inside a callback the expected type no longer arrives.
type Deep = Result<{ kind: "x" }, "e">;
const fail = () => "e" as const;
// @ts-expect-error the literal widens to string
export const deep: Deep = Result.andThen(sure, () =>
  Result.mapError(Result.ok({ kind: "x" }), fail),
);
export const deepAnnotated: Deep = Result.andThen(
  sure,
  (): Deep => Result.mapError(Result.ok({ kind: "x" }), fail),
);

// A conversion passed as the step of another operation reads its carrier -------------

declare const inner: Validation<{ a: number }, "issue">;
type Converted = Result<{ a: number }, readonly ["issue", ..."issue"[]]>;
const stepped = Result.andThen(Result.ok(inner), Result.fromValidation);
type _Stepped = Assert<Equal<typeof stepped, Converted>>;
const mappedInner = Option.map(Option.some(inner), Result.fromValidation);
type _MappedInner = Assert<Equal<typeof mappedInner, Option<Converted>>>;
const recoveredInner = Result.orElse(Result.err(inner), Result.fromValidation);
type _RecoveredInner = Assert<Equal<typeof recoveredInner, Converted>>;

// A wider expected type does not multiply out a large union ----------------------------

type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type LargeName = `${0 | 1 | 2 | 3}${Digit}${Digit}`;
type Large = {
  [Name in LargeName]: { readonly tag: Name; readonly id: Name };
}[LargeName];
declare const large: Option<Large>;
export const widened: Option<Large | null> = Option.filter(large, () => true);

// An expected type read from the step's own type parameter rejects the step ------------

export const stepThrough = <R extends Option<unknown>>(
  step: () => R,
): Option<Option.Value<R>> => {
  // @ts-expect-error the expected type is not resolved while R is a parameter
  const direct: Option<Option.Value<R>> = Option.andThen(large, step);
  const result = Option.andThen(large, step);
  return direct.some ? direct : result;
};

// A generic function passed by name in generic code is resolved at the call -------------

declare const parseText: <X>(value: X) => Result<X, "parse">;
declare const checkText: <X>(value: X) => Result<X, "check">;
export const chained = <T extends string>(
  result: Result<T, "read">,
): Result<T, "read" | "parse" | "check"> =>
  Result.andThen(Result.andThen(result, parseText), checkText);
const wrapPresent = <T extends { a: number }>(option: Option<T>) =>
  Option.map(option, Option.some);
declare const present: Option<{ a: 1; b: 2 }>;
const wrapped = wrapPresent(present);
type _Wrapped = Assert<Equal<typeof wrapped, Option<Option<{ a: 1; b: 2 }>>>>;
const settle = <T extends string>(validation: Validation<T, "issue">) =>
  Validation.match(validation, { valid: Option.some, invalid: Option.none });
declare const settling: Validation<"a", "issue">;
const settled = settle(settling);
export const settledOption: Option<"a"> = settled;
export const settledBack: typeof settled = settledOption;

// A callback may return a generic call that only its return type decides ----------

type Field = { readonly name: string };
declare const find: <E extends Field = Field>(id: string) => E | null;
declare const lookUp: (id: string) => Option<Field>;
declare const check: (id: string) => Result<Field, "check">;
declare const fields: Option<string>;
declare const reading: Result<string, "read">;
declare const checking: Validation<string, string>;
const found = Option.map(fields, (id) => find(id));
type _Found = Assert<Equal<typeof found, Option<Field | null>>>;
const foundEither = Result.match(reading, {
  ok: (id) => find(id),
  err: () => find("default"),
});
type _FoundEither = Assert<Equal<typeof foundEither, Field | null>>;
const foundIssue = Validation.mapIssue(checking, (issue) => find(issue));
type _FoundIssue = Assert<Equal<typeof foundIssue, Validation<string, Field | null>>>;
const foundAttempt = Result.attempt(
  () => find("id"),
  () => find("default"),
);
type _FoundAttempt = Assert<
  Equal<typeof foundAttempt, Result<Field | null, Field | null>>
>;
const foundAsync = Result.attemptAsync(async () => find("id"), String);
type _FoundAsync = Assert<
  Equal<typeof foundAsync, Promise<Result<Field | null, string>>>
>;
// @ts-expect-error -- the lookup may find a field
export const neverFound: Option<null> = Option.map(fields, (id) => find(id));

declare const fallbackField: Field;
const nestedField = Option.map(fields, (id) =>
  Option.unwrapOr(Option.andThen(Option.some(id), lookUp), fallbackField),
);
type _NestedField = Assert<Equal<typeof nestedField, Option<Field>>>;
const nestedMatch = Validation.match(checking, {
  valid: (id) => Result.unwrapOr(Result.andThen(Result.ok(id), check), fallbackField),
  invalid: () => null,
});
type _NestedMatch = Assert<Equal<typeof nestedMatch, Field | null>>;

// The expected type reaches such a call.
type Labelled = Field & { readonly label: string };
declare const parseAs: <T extends object>(source: string) => T;
export const parsedField: Option<Labelled> = Option.map(fields, (id) => parseAs(id));
export const foundLabelled: Result<Labelled | null, string> = Result.map(
  reading,
  (id) => find(id),
);
export const parsedAttempt: Result<Labelled, string> = Result.attempt(
  () => parseAs("id"),
  String,
);

// A method of a returned object reads the object itself.
const counter = Option.map(fields, (id) => ({
  id,
  size: id.length,
  toString() {
    return `${this.id}:${this.size}`;
  },
  next() {
    return this.size + 1;
  },
  self() {
    return this;
  },
}));
if (counter.some) {
  const size: number = counter.value.self().size;
  const text: string = counter.value.toString();
  void [size, text];
}
