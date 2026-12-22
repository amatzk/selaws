import { Result as RootResult } from "../src/index.js";
import {
  all,
  andThen,
  attempt,
  attemptAsync,
  err,
  flatten,
  map,
  mapError,
  ok,
  orElse,
  Result,
  unwrapOrElse,
} from "../src/result.js";
import type { Assert, Equal, IsNever, Untyped } from "./_type-assert.js";

const literalOk = ok(1 as const);
const literalErr = err("bad" as const);

type _OkShape = Assert<Equal<typeof literalOk, Result<1, never>>>;
type _ErrShape = Assert<Equal<typeof literalErr, Result<never, "bad">>>;
type _SuccessProjection = Assert<
  Equal<Result.Value<Result.Ok<1> | Result.Err<"e">>, 1>
>;
type _ErrorProjection = Assert<
  Equal<Result.Error<Result.Ok<1> | Result.Err<"e">>, "e">
>;

declare const input: Result<number, "parse">;

if (input.ok) {
  const value: number = input.value;
  void value;
  // @ts-expect-error the error arm is absent after narrowing
  input.error;
} else {
  const error: "parse" = input.error;
  void error;
  // @ts-expect-error the value arm is absent after narrowing
  input.value;
}

const mapped = map(input, (value) => value.toString());
type _Mapped = Assert<Equal<typeof mapped, Result<string, "parse">>>;

const mappedError = mapError(input, (error) => ({ kind: error }) as const);
type _MappedError = Assert<
  Equal<typeof mappedError, Result<number, Readonly<{ kind: "parse" }>>>
>;

const chained = andThen(
  input,
  (value): Result<string, "negative"> =>
    value >= 0 ? ok(String(value)) : err("negative"),
);
type _Chained = Assert<Equal<typeof chained, Result<string, "parse" | "negative">>>;

const recovered = orElse(
  input,
  (error): Result<string, "fallback"> =>
    error === "parse" ? ok("recovered") : err("fallback"),
);
type _Recovered = Assert<Equal<typeof recovered, Result<number | string, "fallback">>>;

declare const nested: Result<Result<number, "inner">, "outer">;
const flattened = flatten(nested);
type _Flattened = Assert<Equal<typeof flattened, Result<number, "inner" | "outer">>>;

declare const first: Result<number, "first">;
declare const second: Result<string, "second">;
const tuple = all([first, second] as const);
type _Tuple = Assert<
  Equal<typeof tuple, Result<readonly [number, string], "first" | "second">>
>;

const empty = all([] as const);
type _Empty = Assert<Equal<typeof empty, Result<readonly [], never>>>;

const mutableResultTuple: [Result<number, "first">] = [first];
const mutableResultTupleAll = all(mutableResultTuple);
type _MutableTuple = Assert<
  Equal<typeof mutableResultTupleAll, Result<readonly [number], "first">>
>;

declare const broadResults: Result<number, "issue">[];
const mutableResultList = all(broadResults);
type _MutableList = Assert<
  Equal<typeof mutableResultList, Result<readonly number[], "issue">>
>;

declare const readonlyBroadResults: readonly Result<number, "issue">[];
const broadResultList = all(readonlyBroadResults);
type _BroadResultList = Assert<
  Equal<typeof broadResultList, Result<readonly number[], "issue">>
>;

declare const nonCallableThenCompletion: { then: string };
declare const callableThenCompletion: { then(): number };
declare const broadCallableThenCompletion: { then: FunctionConstructor["prototype"] };
type CallSignatureThen = {
  (): void;
  readonly tag: "callable";
};
declare const callSignatureThenCompletion: { then: CallSignatureThen };
declare const constructSignatureThenCompletion: {
  readonly then: new () => object;
};

const captured = attempt(
  () => 1,
  (caught) => String(caught),
);
type _Captured = Assert<Equal<typeof captured, Result<number, string>>>;

const jsonCaptured = attempt(
  () => JSON.parse("{}"),
  (caught) => String(caught),
);
const jsonCapturedResult: Result<unknown, string> = jsonCaptured;
void jsonCapturedResult;

attempt(
  // @ts-expect-error synchronous capture rejects Promise-returning thunks
  () => Promise.resolve(1),
  (caught) => String(caught),
);

declare const maybeAsyncRead: () => number | Promise<number>;
// @ts-expect-error synchronous capture rejects thunks that may return a PromiseLike
attempt(maybeAsyncRead, (caught) => String(caught));

attempt(
  () => nonCallableThenCompletion,
  (caught) => String(caught),
);
attempt(
  // @ts-expect-error synchronous capture rejects callable-then return shapes
  () => callableThenCompletion,
  (caught) => String(caught),
);
attempt(
  // @ts-expect-error synchronous capture rejects broad Function-typed then returns
  () => broadCallableThenCompletion,
  (caught) => String(caught),
);
attempt(
  // @ts-expect-error synchronous capture rejects call-signature interface then returns
  () => callSignatureThenCompletion,
  (caught) => String(caught),
);
attempt(
  // @ts-expect-error synchronous capture rejects construct-signature then returns
  () => constructSignatureThenCompletion,
  (caught) => String(caught),
);

const captureGenericString = <T extends string>(value: T): Result<T, string> => {
  return attempt(
    () => value,
    (caught) => String(caught),
  );
};

const captureGenericObject = <T extends { readonly value: number }>(
  value: T,
): Result<T, string> => {
  return attempt(
    () => value,
    (caught) => String(caught),
  );
};

const genericString = captureGenericString("literal" as const);
type _GenericStringCapture = Assert<
  Equal<typeof genericString, Result<"literal", string>>
>;

const genericObject = captureGenericObject({ value: 1, tag: "x" } as const);
type _GenericObjectCapture = Assert<
  Equal<typeof genericObject, Result<Readonly<{ value: 1; tag: "x" }>, string>>
>;

const capturedAsync = attemptAsync(
  async () => 1,
  (caught) => String(caught),
);
type _CapturedAsync = Assert<
  Equal<typeof capturedAsync, Promise<Result<number, string>>>
>;

void attemptAsync(
  // @ts-expect-error asynchronous capture requires a PromiseLike-returning thunk
  () => 1,
  (caught) => String(caught),
);

// @ts-expect-error asynchronous capture requires every return path to be PromiseLike
void attemptAsync(maybeAsyncRead, (caught) => String(caught));

const thrown = unwrapOrElse(input, (error) => {
  throw new Error(error);
});
type _Thrown = Assert<Equal<typeof thrown, number>>;

const facadeOk = Result.ok(1);
type _Facade = Assert<Equal<typeof facadeOk, Result<number, never>>>;
type _RootAndFocusedFacadeAgree = Assert<Equal<typeof RootResult, typeof Result>>;

const facadeCaptured = Result.attempt(
  () => 1 as const,
  (caught) => String(caught),
);
type _FacadeCaptured = Assert<Equal<typeof facadeCaptured, Result<1, string>>>;

const rootFacadeCaptured = RootResult.attempt(
  () => "value" as const,
  (caught) => String(caught),
);
type _RootFacadeCaptured = Assert<
  Equal<typeof rootFacadeCaptured, Result<"value", string>>
>;

const rootFacadeCapturedAsync = RootResult.attemptAsync(
  async () => 1,
  (caught) => String(caught),
);
type _RootFacadeCapturedAsync = Assert<
  Equal<typeof rootFacadeCapturedAsync, Promise<Result<number, string>>>
>;

// Collectors read positions only; other array properties are neither outputs
// nor a way to lose the element type.
const decoratedCollectorInput = Object.assign([ok(1)] as const, {
  meta: ok("not a position"),
});
const decoratedCollected = all(decoratedCollectorInput);
type _DecoratedCollected = Assert<
  Equal<typeof decoratedCollected, Result<readonly number[], never>>
>;

const flatOkOk = flatten(ok(ok(1 as const)));
type _FlatOkOk = Assert<Equal<typeof flatOkOk, Result<1, never>>>;
const flatOkErr = flatten(ok(err("inner" as const)));
type _FlatOkErr = Assert<Equal<typeof flatOkErr, Result<never, "inner">>>;

declare const unionInner: Result<Result.Ok<1> | Result.Err<"a">, "b">;
const flatUnionInner = flatten(unionInner);
type _FlatUnionInner = Assert<Equal<typeof flatUnionInner, Result<1, "a" | "b">>>;

// Contextual literals and point-free use survive flatten.
const flatContextual: Result<"a", "inner" | "outer"> = flatten(ok(ok("a")));
void flatContextual;
const flatPointFree = map(ok(ok(ok(1))), flatten);
type _FlatPointFree = Assert<
  Equal<typeof flatPointFree, Result<Result<number, never>, never>>
>;

// A callback that never returns contributes never; any contributes unknown.
const divergingAndThen = andThen(input, (): never => {
  throw new Error("diverges");
});
type _DivergingAndThen = Assert<Equal<typeof divergingAndThen, Result<never, "parse">>>;

// Each return path contributes its own value and error.
const heterogeneous = andThen(input, (value) => {
  if (value === 1) return err({ kind: "p" } as const);
  if (value === 2) return err({ kind: "q" } as const);
  return value === 3 ? ok("three" as const) : ok(4 as const);
});
type _Heterogeneous = Assert<
  Equal<
    typeof heterogeneous,
    Result<"three" | 4, "parse" | { readonly kind: "p" } | { readonly kind: "q" }>
  >
>;
const recoveredHeterogeneous = orElse(input, (error) =>
  error === "parse" ? err("q" as const) : err("p" as const),
);
type _RecoveredHeterogeneous = Assert<
  Equal<typeof recoveredHeterogeneous, Result<number, "p" | "q">>
>;

// The caller's expected type reaches literals inside the callback.
async function andThenContextual(): Promise<
  Result<{ k: "a" | "b" }, "parse" | { kind: "p" }>
> {
  return andThen(input, (value) => {
    if (value === 1) return ok({ k: "a" });
    if (value === 2) return err({ kind: "p" });
    return ok({ k: "b" });
  });
}
void andThenContextual;
type ParsedNumber = Result<number, "parse">;
// @ts-expect-error a literal outside the expected type is rejected
const andThenWrongLiteral: ParsedNumber = andThen(input, () => err("p"));
void andThenWrongLiteral;
const andThenReturnsAny = andThen(input, (): Untyped => ok(1));
type _AndThenReturnsAny = Assert<
  Equal<typeof andThenReturnsAny, Result<unknown, unknown>>
>;
const orElseReturnsAny = orElse(input, (): Untyped => ok(1));
type _OrElseReturnsAny = Assert<
  Equal<typeof orElseReturnsAny, Result<unknown, unknown>>
>;
const asyncReturnsAny = attemptAsync((): Untyped => 1, String);
type _AsyncReturnsAny = Assert<
  Equal<typeof asyncReturnsAny, Promise<Result<Untyped, string>>>
>;

// Contextual literal errors survive asynchronous capture.
const asyncContextual: Promise<Result<number, "offline">> = attemptAsync(
  async () => 1,
  () => "offline",
);
void asyncContextual;

type _ErrSuccessIsNever = Assert<IsNever<Result.Value<Result.Err<"e">>>>;

// The discriminant narrows, directly and as an inferred predicate.
if (input.ok) {
  const okVal: number = input.value;
  void okVal;
} else {
  const errVal: "parse" = input.error;
  void errVal;
}
const errors = [input].filter((result) => !result.ok).map(({ error }) => error);
type _Errors = Assert<Equal<typeof errors, "parse"[]>>;

// flatten(any) widens conservatively to Result<unknown, unknown> rather than fabricating Result<never, never>
declare const anyResult: Untyped;
const flatAnyResult = flatten(anyResult);
type _FlatAnyResult = Assert<Equal<typeof flatAnyResult, Result<unknown, unknown>>>;

declare const resultOfAny: Result<Untyped, "outer">;
const flatResultOfAny = flatten(resultOfAny);
type _FlatResultOfAny = Assert<Equal<typeof flatResultOfAny, Result<unknown, unknown>>>;
const flatOkAny = flatten(ok(anyResult));
type _FlatOkAny = Assert<Equal<typeof flatOkAny, Result<unknown, unknown>>>;

const andThenAny = andThen(input, anyResult);
type _AndThenAny = Assert<Equal<typeof andThenAny, Result<unknown, unknown>>>;
const orElseAny = orElse(input, anyResult);
type _OrElseAny = Assert<Equal<typeof orElseAny, Result<unknown, unknown>>>;

const asyncAnyRead = attemptAsync(anyResult, (caught) => String(caught));
type _AsyncAnyRead = Assert<
  Equal<typeof asyncAnyRead, Promise<Result<unknown, string>>>
>;
const asyncAnyMap = attemptAsync(async () => 1, anyResult);
type _AsyncAnyMap = Assert<Equal<typeof asyncAnyMap, Promise<Result<number, unknown>>>>;
const asyncBothAny = attemptAsync(anyResult, anyResult);
type _AsyncBothAny = Assert<
  Equal<typeof asyncBothAny, Promise<Result<unknown, unknown>>>
>;

const genericFlattenResult = <T, E, F>(
  nestedRes: Result<Result<T, F>, E>,
): Result<T, E | F> => {
  return flatten(nestedRes);
};
void genericFlattenResult;
