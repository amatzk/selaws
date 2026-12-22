import { Validation as RootValidation } from "../src/index.js";
import { none, some } from "../src/option.js";
import { err, Result } from "../src/result.js";
import {
  all,
  fromOption,
  fromResult,
  invalid,
  map,
  mapIssue,
  struct,
  type Validation,
  valid,
} from "../src/validation.js";

import type { Assert, Equal } from "./_type-assert.js";

const literalValid = valid(1 as const);
const literalInvalid = invalid("bad" as const);
const heterogeneousInvalid = invalid("bad" as const, 2 as const);

type _ValidShape = Assert<Equal<typeof literalValid, Validation<1, never>>>;
type _InvalidShape = Assert<Equal<typeof literalInvalid, Validation<never, "bad">>>;
type _HeterogeneousInvalid = Assert<
  Equal<typeof heterogeneousInvalid, Validation<never, "bad" | 2>>
>;
type _ValueProjection = Assert<
  Equal<Validation.Value<Validation<number, "e">>, number>
>;
type _IssueProjection = Assert<Equal<Validation.Issue<Validation<number, "e">>, "e">>;

// @ts-expect-error Invalid must always contain at least one issue
invalid();

declare const input: Validation<number, "parse" | "range">;

if (input.valid) {
  const value: number = input.value;
  void value;
  // @ts-expect-error Valid carries no issues
  input.issues;
} else {
  const issues: readonly ["parse" | "range", ...("parse" | "range")[]] = input.issues;
  void issues;
  // @ts-expect-error Invalid exposes issues, not the old errors property
  input.errors;
  // @ts-expect-error Invalid carries no value
  input.value;
}

const mapped = map(input, (value) => value.toString());
type _Mapped = Assert<Equal<typeof mapped, Validation<string, "parse" | "range">>>;

const mappedIssue = mapIssue(input, (issue) => ({ kind: issue }) as const);
// @ts-expect-error Validation no longer exposes the old mapError alias
RootValidation.mapError(input, (issue) => issue);
type _MappedError = Assert<
  Equal<typeof mappedIssue, Validation<number, Readonly<{ kind: "parse" | "range" }>>>
>;

declare const first: Validation<number, "first">;
declare const second: Validation<string, "second">;
const tuple = all([first, second] as const);
type _Tuple = Assert<
  Equal<typeof tuple, Validation<readonly [number, string], "first" | "second">>
>;

const empty = all([] as const);
type _Empty = Assert<Equal<typeof empty, Validation<readonly [], never>>>;

const mutableValidationTuple: [Validation<number, "first">] = [first];
const mutableValidationTupleAll = all(mutableValidationTuple);
type _MutableTuple = Assert<
  Equal<typeof mutableValidationTupleAll, Validation<readonly [number], "first">>
>;

declare const broadValidations: Validation<number, "issue">[];
const mutableValidationList = all(broadValidations);
type _MutableList = Assert<
  Equal<typeof mutableValidationList, Validation<readonly number[], "issue">>
>;

declare const readonlyBroadValidations: readonly Validation<number, "issue">[];
const broadValidationList = all(readonlyBroadValidations);
type _BroadValidationList = Assert<
  Equal<typeof broadValidationList, Validation<readonly number[], "issue">>
>;

const record = struct([
  ["name", valid("alice")],
  ["age", valid(20)],
]);
type _Struct = Assert<
  Equal<typeof record, Validation<Readonly<{ name: string; age: number }>, never>>
>;

const prebuiltEntries = [
  ["name", valid("alice")],
  ["age", invalid("age" as const)],
] as const;
const prebuiltRecord = struct(prebuiltEntries);
type _PrebuiltStruct = Assert<
  Equal<
    typeof prebuiltRecord,
    Validation<Readonly<{ name: string; age: never }>, "age">
  >
>;

const symbolKey: unique symbol = Symbol("key");
// @ts-expect-error a unique symbol type may denote different runtime keys on separate calls
struct([[symbolKey, valid(1 as const)]]);

declare const uncertainName: Validation<string, "name">;
declare const uncertainNumber: Validation<number, "number">;
const uncertainRecord = struct([
  ["name", uncertainName],
  ["number", uncertainNumber],
]);
type _UncertainStruct = Assert<
  Equal<
    typeof uncertainRecord,
    Validation<Readonly<{ name: string; number: number }>, "name" | "number">
  >
>;

declare const broadEntries: readonly (readonly [
  string,
  Validation<unknown, unknown>,
])[];
// @ts-expect-error broad arrays do not identify one exact finite struct
struct(broadEntries);

declare const broadKey: string;
// @ts-expect-error one runtime key cannot stand for a broad string key space
struct([[broadKey, valid(1)]]);

declare const broadSymbolKey: symbol;
// @ts-expect-error a symbol does not name a struct field
struct([[broadSymbolKey, valid(1)]]);

// @ts-expect-error duplicate runtime keys do not define one struct field set
struct([
  ["name", valid("first")],
  ["name", valid("second")],
]);

const hostileStruct = struct([
  ["__proto__", valid(1)],
  ["toString", valid(2)],
  ["", valid(3)],
  ["0", valid(4)],
]);
void hostileStruct;

// @ts-expect-error duplicate __proto__ struct keys are rejected
struct([
  ["__proto__", valid(1)],
  ["__proto__", valid(2)],
]);
// @ts-expect-error duplicate empty-string struct keys are rejected
struct([
  ["", valid(1)],
  ["", valid(2)],
]);
// @ts-expect-error duplicate numeric-string struct keys are rejected
struct([
  ["0", valid(1)],
  ["0", valid(2)],
]);

const distantUnique = struct([
  ["distant0", valid(0)],
  ["distant1", valid(1)],
  ["distant2", valid(2)],
  ["distant3", valid(3)],
  ["distant4", valid(4)],
  ["distant5", valid(5)],
  ["distant6", valid(6)],
  ["distant7", valid(7)],
  ["distant8", valid(8)],
  ["distant9", valid(9)],
  ["distant10", valid(10)],
  ["distant11", valid(11)],
  ["distant12", valid(12)],
  ["distant13", valid(13)],
  ["distant14", valid(14)],
  ["distant15", valid(15)],
  ["distant16", valid(16)],
  ["distant17", valid(17)],
  ["distant18", valid(18)],
  ["distant19", valid(19)],
  ["distant20", valid(20)],
]);
void distantUnique;

// @ts-expect-error a duplicate pair far into the tuple is rejected
struct([
  ["distant0", valid(0)],
  ["distant1", valid(1)],
  ["distant2", valid(2)],
  ["distant3", valid(3)],
  ["distant4", valid(4)],
  ["distant5", valid(5)],
  ["distant6", valid(6)],
  ["distant7", valid(7)],
  ["distant8", valid(8)],
  ["distant9", valid(9)],
  ["distant", valid(10)],
  ["distant11", valid(11)],
  ["distant12", valid(12)],
  ["distant13", valid(13)],
  ["distant14", valid(14)],
  ["distant15", valid(15)],
  ["distant16", valid(16)],
  ["distant17", valid(17)],
  ["distant18", valid(18)],
  ["distant19", valid(19)],
  ["distant", valid(20)],
]);

declare const unionEntries:
  | readonly [readonly ["name", Validation<string, "name">]]
  | readonly [readonly ["age", Validation<number, "age">]];
// @ts-expect-error a union of entry lists is not one exact runtime struct
struct(unionEntries);

const fullEntries = [
  ["name", valid("alice")],
  ["hidden", invalid("hidden" as const)],
] as const;
// @ts-expect-error tuple length prevents hidden runtime fields through width subtyping
const narrowedEntries: readonly [(typeof fullEntries)[0]] = fullEntries;
void narrowedEntries;

const mutableStructEntry: ["name", Validation<string, never>] = [
  "name",
  valid("alice"),
];
// @ts-expect-error mutable key pairs can be widened and changed before struct
struct([mutableStructEntry]);

const mutableStructEntries: [readonly ["name", Validation<string, never>]] = [
  ["name", valid("alice")],
];
// @ts-expect-error mutable outer tuples can be widened and changed before struct
struct(mutableStructEntries);

declare const result: Result<number, "result-issue">;
const validationFromResult = fromResult(result);
type _FromResult = Assert<
  Equal<typeof validationFromResult, Validation<number, "result-issue">>
>;

const validationFromOption = fromOption(some(1), () => "missing" as const);
type _FromOption = Assert<
  Equal<typeof validationFromOption, Validation<number, "missing">>
>;

const missingValidation = fromOption(none(), () => "missing" as const);
type _MissingOption = Assert<
  Equal<typeof missingValidation, Validation<never, "missing">>
>;

const resultFromOption = Result.fromOption(some(1), () => "missing" as const);
type _ResultFromOption = Assert<
  Equal<typeof resultFromOption, Result<number, "missing">>
>;

const validResultFromValidation = Result.fromValidation(valid(1 as const));
type _ValidResultFromValidation = Assert<
  Equal<typeof validResultFromValidation, Result<1, never>>
>;

const resultFromValidation = Result.fromValidation(
  invalid("first" as const, "second" as const),
);
type _ResultFromValidation = Assert<
  Equal<
    typeof resultFromValidation,
    Result<never, readonly ["first" | "second", ...("first" | "second")[]]>
  >
>;

const nestedIssue = fromResult(err(["a", "b"] as const));
type _NestedIssue = Assert<
  Equal<typeof nestedIssue, Validation<never, readonly ["a", "b"]>>
>;

const rootValid: RootValidation<number, never> = RootValidation.valid(1);
type _RootFacade = Assert<Equal<typeof rootValid, RootValidation<number, never>>>;

void literalValid;
void literalInvalid;
void heterogeneousInvalid;

declare const alternativeStringKey: "a" | "b";
declare const alternativeSymbolA: unique symbol;
declare const alternativeSymbolB: unique symbol;
declare const alternativeSymbolKey:
  | typeof alternativeSymbolA
  | typeof alternativeSymbolB;
declare const mixedAlternativeKey: "a" | typeof alternativeSymbolA;
// @ts-expect-error one key cannot supply both properties
struct([[alternativeStringKey, valid(1)]]);
// @ts-expect-error same rule for symbol keys
struct([[alternativeSymbolKey, valid(1)]]);
// @ts-expect-error same rule across scalar key kinds
struct([[mixedAlternativeKey, valid(1)]]);
declare const alternativePair:
  | readonly ["a", Validation<number, never>]
  | readonly ["b", Validation<number, never>];
// @ts-expect-error alternative entry names cannot form one exact product
struct([alternativePair]);
// Conditional data is distinct from conditional keys.
declare const conditionalValue: Validation<number, "invalid">;
const conditionalProduct = struct([["fixed", conditionalValue]]);
if (conditionalProduct.valid) {
  const value: number = conditionalProduct.value.fixed;
  void value;
}

declare enum ValidationKeyEnum {
  A = "a",
}
// @ts-expect-error the named enum type is not the raw runtime property key
struct([[ValidationKeyEnum.A, valid(1)]]);

// Collectors read positions only; other array properties are neither outputs
// nor a way to lose the element type.
const decoratedCollectorInput = Object.assign([valid(1)] as const, {
  meta: valid("not a position"),
});
const decoratedCollected = all(decoratedCollectorInput);
type _DecoratedCollected = Assert<
  Equal<typeof decoratedCollected, Validation<readonly number[], never>>
>;

// never collapses cleanly in ClosedStructEntries
declare const neverEntries: never;
const neverStruct = struct(neverEntries);
void neverStruct;

// never struct key is rejected as an invalid struct entry
const neverKeyEntry: readonly [readonly [never, Validation<1, never>]] = [
  [neverEntries, valid(1 as const)],
];
// @ts-expect-error never struct key cannot declare a concrete field name
struct(neverKeyEntry);

// The discriminant narrows, directly and as an inferred predicate.
if (input.valid) {
  const validVal: number = input.value;
  void validVal;
} else {
  const invalidIssues: readonly ["parse" | "range", ...("parse" | "range")[]] =
    input.issues;
  void invalidIssues;
}
const firstIssues = [input]
  .filter((validation) => !validation.valid)
  .map(({ issues }) => issues[0]);
type _FirstIssues = Assert<Equal<typeof firstIssues, ("parse" | "range")[]>>;

declare const openEntries: readonly (readonly ["a", Validation<number, string>])[];
// @ts-expect-error an open length does not define one exact product
struct(openEntries);

const decoratedEntries = Object.assign([["a", valid(1)]] as const, { meta: 1 });
// @ts-expect-error extra properties hide the exact entry positions
struct(decoratedEntries);

// Every position contributes its issue type, not only the first.
declare const mixedIssues: Readonly<{
  valid: false;
  issues: readonly ["neg", Readonly<{ code: 1 }>];
}>;
type _MixedIssue = Assert<
  Equal<Validation.Issue<typeof mixedIssues>, "neg" | Readonly<{ code: 1 }>>
>;
mapIssue(mixedIssues, (issue) => {
  // @ts-expect-error an object issue has no toUpperCase
  return issue.toUpperCase();
});

// The keys are concrete, so a generic Validation is a valid entry.
const pair = <V extends Validation<unknown, unknown>>(validation: V) =>
  struct([
    ["a", validation],
    ["b", validation],
  ]);
declare const numeric: Validation<number, "e">;
const paired = pair(numeric);
type _Paired = Assert<
  Equal<typeof paired, Validation<Readonly<{ a: number; b: number }>, "e">>
>;

// An explicit issue type is checked against every issue.
const explicitIssue = invalid<"a" | "b">("a", "b");
type _ExplicitIssue = Assert<Equal<typeof explicitIssue, Validation<never, "a" | "b">>>;
// @ts-expect-error the issue is outside the explicit type
invalid<"a" | "b">("c");
