import { Option as RootOption, type Option as RootOptionType } from "../src/index.js";
import {
  all,
  andThen,
  filter,
  flatten,
  fromNullable,
  fromUndefined,
  map,
  none,
  type Option,
  orElse,
  some,
  unwrapOr,
} from "../src/option.js";
import type { Assert, Equal, Untyped } from "./_type-assert.js";

const literalSome = some(1 as const);
const literalNone = none();

type _SomeShape = Assert<Equal<typeof literalSome, Option<1>>>;
type _NoneShape = Assert<Equal<typeof literalNone, Option<never>>>;
type _ValueProjection = Assert<Equal<Option.Value<Option.Some<1> | Option.None>, 1>>;

declare const input: Option<string | number>;

if (input.some) {
  const value: string | number = input.value;
  void value;
} else {
  const absent: Option.None = input;
  void absent;
  // @ts-expect-error Option.None carries no value
  input.value;
}

const mapped = RootOption.map(input, (value) => String(value));
type _Mapped = Assert<Equal<typeof mapped, Option<string>>>;

const chained = andThen(input, (value) =>
  typeof value === "number" ? some(value + 1) : none(),
);
type _Chained = Assert<Equal<typeof chained, Option<number>>>;

const recovered = orElse(input, () => some(true));
type _Recovered = Assert<Equal<typeof recovered, Option<string | number | boolean>>>;

declare const nested: Option<Option<number>>;
const flattened = flatten(nested);
type _Flattened = Assert<Equal<typeof flattened, Option<number>>>;

const narrowed = filter(input, (value): value is string => typeof value === "string");
type _Filtered = Assert<Equal<typeof narrowed, Option<string>>>;

declare const first: Option<number>;
declare const second: Option<string>;
const tuple = all([first, second] as const);
type _Tuple = Assert<Equal<typeof tuple, Option<readonly [number, string]>>>;

const empty = all([] as const);
type _Empty = Assert<Equal<typeof empty, Option<readonly []>>>;

const mutableOptionTuple: [Option<number>] = [first];
const mutableOptionTupleAll = all(mutableOptionTuple);
type _MutableTuple = Assert<
  Equal<typeof mutableOptionTupleAll, Option<readonly [number]>>
>;

declare const broadOptions: Option<number>[];
const mutableOptionList = all(broadOptions);
type _MutableList = Assert<Equal<typeof mutableOptionList, Option<readonly number[]>>>;

declare const readonlyBroadOptions: readonly Option<number>[];
const broadOptionList = all(readonlyBroadOptions);
type _BroadOptionList = Assert<
  Equal<typeof broadOptionList, Option<readonly number[]>>
>;

declare const maybeUndefined: string | null | undefined;
const onlyUndefinedAbsent = fromUndefined(maybeUndefined);
type _FromUndefined = Assert<Equal<typeof onlyUndefinedAbsent, Option<string | null>>>;

const nullishAbsent = fromNullable(maybeUndefined);
type _FromNullable = Assert<Equal<typeof nullishAbsent, Option<string>>>;

const undefinedValue = unwrapOr(first, undefined);
type _UndefinedExit = Assert<Equal<typeof undefinedValue, number | undefined>>;

const nullableValue = unwrapOr(first, null);
type _NullExit = Assert<Equal<typeof nullableValue, number | null>>;

const rootSome: RootOption<number> = RootOption.some(1);
type _RootFacade = Assert<Equal<typeof rootSome, RootOptionType<number>>>;

void literalSome;
void literalNone;

// Collectors read positions only; other array properties are neither outputs
// nor a way to lose the element type.
const decoratedCollectorInput = Object.assign([some(1)] as const, {
  meta: some("not a position"),
});
const decoratedCollected = all(decoratedCollectorInput);
type _DecoratedCollected = Assert<
  Equal<typeof decoratedCollected, Option<readonly number[]>>
>;

const flatSomeSome = flatten(some(some(1 as const)));
type _FlatSomeSome = Assert<Equal<typeof flatSomeSome, Option<1>>>;
const flatSomeNone = flatten(some(none()));
type _FlatSomeNone = Assert<Equal<typeof flatSomeNone, Option<never>>>;

// Contextual literals and point-free use survive flatten.
const flatContextual: Option<"a" | "b"> = flatten(some(some("a")));
void flatContextual;
const flatPointFree = map(some(some(some(1))), flatten);
type _FlatPointFree = Assert<Equal<typeof flatPointFree, Option<Option<number>>>>;

// A callback that never returns, or an absent payload, contributes never; any
// contributes unknown.
const flatNoneOnly = flatten(none());
type _FlatNoneOnly = Assert<Equal<typeof flatNoneOnly, Option<never>>>;
const divergingAndThen = andThen(input, (): never => {
  throw new Error("diverges");
});
type _DivergingAndThen = Assert<Equal<typeof divergingAndThen, Option<never>>>;

// Each return path contributes its own payload.
const heterogeneous = andThen(input, (value) => {
  if (value === 1) return some(1 as const);
  if (value === "a") return some("a" as const);
  return none();
});
type _Heterogeneous = Assert<Equal<typeof heterogeneous, Option<1 | "a">>>;
declare const nestedUnion: Option<Option<number> | Option<string>>;
const flatNestedUnion = flatten(nestedUnion);
type _FlatNestedUnion = Assert<Equal<typeof flatNestedUnion, Option<number | string>>>;

// The caller's expected type reaches literals inside the callback.
const andThenContextual: Option<{ k: "a" | "b" }> = andThen(input, (value) => {
  if (value === 1) return some({ k: "a" });
  return some({ k: "b" });
});
void andThenContextual;
const orElseContextual: Option<string | number | true> = orElse(input, () =>
  some(true),
);
void orElseContextual;
// @ts-expect-error a literal outside the expected type is rejected
const andThenWrongLiteral: Option<"a"> = andThen(input, () => some("b"));
void andThenWrongLiteral;

const boundedAndThen = <R extends Option<string>>(next: () => R): Option<string> => {
  return andThen(input, next);
};
void boundedAndThen;
const andThenReturnsAny = andThen(input, (): Untyped => some(1));
type _AndThenReturnsAny = Assert<Equal<typeof andThenReturnsAny, Option<unknown>>>;
const orElseReturnsAny = orElse(input, (): Untyped => some(true));
type _OrElseReturnsAny = Assert<Equal<typeof orElseReturnsAny, Option<unknown>>>;

// filter (boolean predicate + inferred type predicate)
const filteredBool = filter(input, (value) => String(value).length > 0);
type _FilteredBool = Assert<Equal<typeof filteredBool, Option<string | number>>>;
const filteredInferredGuard = filter(input, (value) => typeof value === "number");
type _FilteredInferredGuard = Assert<
  Equal<typeof filteredInferredGuard, Option<number>>
>;

// Any-typed match handler widens conservatively to unknown rather than collapsing to never
declare const anyMatchHandler: Untyped;
const matchWithAnyBranch = RootOption.match(some(1), {
  some: anyMatchHandler,
  none: () => 1,
});
type _MatchWithAnyBranch = Assert<Equal<typeof matchWithAnyBranch, unknown>>;
const matchWithAnyAndDiverging = RootOption.match(some(1), {
  some: anyMatchHandler,
  none: (): never => {
    throw new Error("diverges");
  },
});
type _MatchWithAnyAndDiverging = Assert<
  Equal<typeof matchWithAnyAndDiverging, unknown>
>;

// The discriminant narrows, directly and as an inferred predicate.
if (input.some) {
  const presentVal: string | number = input.value;
  void presentVal;
} else {
  const absentVal: Option.None = input;
  void absentVal;
}
const presentValues = [input].filter((option) => option.some).map(({ value }) => value);
type _PresentValues = Assert<Equal<typeof presentValues, (string | number)[]>>;

// flatten(any) widens conservatively to Option<unknown> rather than fabricating Option<never>
declare const anyOption: Untyped;
const flatAnyOption = flatten(anyOption);
type _FlatAnyOption = Assert<Equal<typeof flatAnyOption, Option<unknown>>>;

declare const optionOfAny: Option<Untyped>;
const flatOptionOfAny = flatten(optionOfAny);
type _FlatOptionOfAny = Assert<Equal<typeof flatOptionOfAny, Option<unknown>>>;
const flatSomeAny = flatten(some(anyOption));
type _FlatSomeAny = Assert<Equal<typeof flatSomeAny, Option<unknown>>>;

const andThenAny = andThen(input, anyOption);
type _AndThenAny = Assert<Equal<typeof andThenAny, Option<unknown>>>;
const orElseAny = orElse(none(), anyOption);
type _OrElseAny = Assert<Equal<typeof orElseAny, Option<unknown>>>;

const genericFlattenOption = <T>(nestedOpt: Option<Option<T>>): Option<T> => {
  return flatten(nestedOpt);
};
void genericFlattenOption;
