import { Evidence } from "../src/evidence.js";
import { Identity } from "../src/identity.js";
import { Option } from "../src/option.js";
import { Protocol } from "../src/protocol.js";
import { Result } from "../src/result.js";
import { Validation } from "../src/validation.js";
import { Variant } from "../src/variant.js";
import { Vocabulary } from "../src/vocabulary.js";
import type { Assert, Equal } from "./_type-assert.js";

// Overloaded callbacks contribute every overload --------------------------------

declare const overloaded: {
  (value: number): number;
  (value: string): string;
};
declare const genericLast: {
  (value: number): number;
  <T>(value: T): "generic";
};
declare const genericFirst: {
  <T>(value: T): "generic";
  (value: number): number;
};
declare const sevenOverloads: {
  (value: 0): 0;
  (value: 1): 1;
  (value: 2): 2;
  (value: 3): 3;
  (value: 4): 4;
  (value: 5): 5;
  (value: number): 6;
};
declare const eightOverloads: {
  (value: 0): 0;
  (value: 1): 1;
  (value: 2): 2;
  (value: 3): 3;
  (value: 4): 4;
  (value: 5): 5;
  (value: 6): 6;
  (value: number): 7;
};

declare const zero: Option<0>;
const singleSignature = Option.map(zero, (_value: number): 1 => 1);
type _SingleSignature = Assert<Equal<typeof singleSignature, Option<1>>>;
const singleGeneric = Option.map(zero, <T>(value: T): readonly [T] => [value]);
type _SingleGeneric = Assert<Equal<typeof singleGeneric, Option<readonly [0]>>>;
const lastGeneric = Option.map(zero, genericLast);
type _GenericLast = Assert<Equal<typeof lastGeneric, Option<number | "generic">>>;
const firstGeneric = Option.map(zero, genericFirst);
type _GenericFirst = Assert<Equal<typeof firstGeneric, Option<number | "generic">>>;
const fromSevenOverloads = Option.map(zero, sevenOverloads);
type _SevenOverloads = Assert<
  Equal<typeof fromSevenOverloads, Option<0 | 1 | 2 | 3 | 4 | 5 | 6>>
>;
const fromEightOverloads = Option.map(zero, eightOverloads);
type _MoreOverloadsWiden = Assert<Equal<typeof fromEightOverloads, Option<unknown>>>;

// A union of callbacks contributes every member ----------------------------------

declare const flag: boolean;
declare const toText: (value: number) => string;
declare const toFlag: (value: number) => boolean;
declare const toOne: (value: number) => 1;
declare const toNumber: (value: number) => number;
declare const unionInput: Option<number>;
const mappedByEither = Option.map(unionInput, flag ? toText : toFlag);
type _MappedByEither = Assert<Equal<typeof mappedByEither, Option<string | boolean>>>;
const mappedByWider = Option.map(unionInput, flag ? toOne : toNumber);
type _MappedByWider = Assert<Equal<typeof mappedByWider, Option<number>>>;
const eliminatedByEither = Option.match(unionInput, {
  some: flag ? toText : toFlag,
  none: () => null,
});
type _EliminatedByEither = Assert<
  Equal<typeof eliminatedByEither, string | boolean | null>
>;
declare const readNumber: () => number;
declare const readText: () => string;
declare const readLater: () => Promise<number>;
const attemptedEither = Result.attempt(flag ? readNumber : readText, () => "e");
type _AttemptedEither = Assert<
  Equal<typeof attemptedEither, Result<number | string, string>>
>;
// @ts-expect-error one member returns a Promise
Result.attempt(flag ? readNumber : readLater, () => "e");
// @ts-expect-error one member returns a Promise
Result.attempt(flag ? readLater : readNumber, () => "e");
const settledEither = Result.attemptAsync(
  () => (flag ? Promise.resolve(1) : Promise.resolve("a")),
  () => 0,
);
type _SettledEither = Assert<
  Equal<typeof settledEither, Promise<Result<number | string, number>>>
>;
// @ts-expect-error one return is not Promise-like
void Result.attemptAsync(() => (flag ? Promise.resolve(1) : 1), String);

// A union of carriers is read member by member ------------------------------------

declare const eitherOption: Option<string> | Option<number>;
declare const eitherResult: Result<number, { k: "a" }> | Result<string, { k: "b" }>;
declare const eitherValidation: Validation<number, "a"> | Validation<string, "b">;
const optionPayload = Option.map(eitherOption, (value) => [value]);
type _OptionPayload = Assert<Equal<typeof optionPayload, Option<(string | number)[]>>>;
const optionKept = Option.filter(eitherOption, (value) => value !== 1);
type _OptionKept = Assert<Equal<typeof optionKept, Option<string | number>>>;
const resultErrors = Result.mapError(eitherResult, (error) => error.k);
type _ResultErrors = Assert<
  Equal<typeof resultErrors, Result<number | string, "a" | "b">>
>;
const validationIssues = Validation.mapIssue(eitherValidation, (issue) => [issue]);
type _ValidationIssues = Assert<
  Equal<typeof validationIssues, Validation<number | string, ("a" | "b")[]>>
>;
const convertedEither = Validation.fromResult(eitherResult);
type _ConvertedEither = Assert<
  Equal<typeof convertedEither, Validation<number | string, { k: "a" } | { k: "b" }>>
>;

// A discriminant that is only boolean keeps its payload ----------------------------

declare const looseOption: { readonly some: boolean; readonly value: number };
type _LoosePayload = Assert<Equal<Option.Value<typeof looseOption>, number>>;

// A generic wrapper keeps the callback law -----------------------------------------

export const mapInside = <T>(option: Option<T>): Option<readonly T[]> =>
  Option.map(option, (value) => [value]);
export const mapWith = <T, U>(option: Option<T>, step: (value: T) => U): Option<U> =>
  Option.map(option, step);
export const withoutNull = <T>(
  option: Option<T>,
  step: (value: T) => Exclude<T, null>,
): Option<Exclude<T, null>> => Option.map(option, step);
export const awaited = <T>(
  result: Result<T, string>,
  step: (value: T) => Awaited<T>,
): Result<Awaited<T>, string> => Result.map(result, step);
export const readWith = <F extends () => number>(read: F): Result<number, string> =>
  Result.attempt(read, () => "e");
export const wrongPayload = <T>(option: Option<T>) =>
  // @ts-expect-error a generic callback receives the payload, not a chosen type
  Option.map(option, (value: string) => value);

// A predicate's parameter annotation does not change the payload --------------------

declare const literalOption: Option<1 | 2>;
const annotatedPredicate = Option.filter(literalOption, (value: number) => value > 1);
type _AnnotatedPredicate = Assert<Equal<typeof annotatedPredicate, Option<1 | 2>>>;

// Conversions stay usable point-free -----------------------------------------------

declare const manyResults: readonly Result<number, "a">[];
const convertedMany = manyResults.map((result) => Validation.fromResult(result));
type _ConvertedMany = Assert<Equal<typeof convertedMany, Validation<number, "a">[]>>;
export const convertPointFree: Option<Validation<number, "a">> = Option.map(
  Option.some(manyResults[0] as Result<number, "a">),
  Validation.fromResult,
);

declare const overloadOption: Option<number>;
declare const overloadResult: Result<number, number>;
declare const overloadValidation: Validation<number, number>;
const overloadMapped = Option.map(overloadOption, overloaded);
type _OverloadMapped = Assert<Equal<typeof overloadMapped, Option<number | string>>>;
const overloadMappedError = Result.mapError(overloadResult, overloaded);
type _OverloadMappedError = Assert<
  Equal<typeof overloadMappedError, Result<number, number | string>>
>;
const overloadMappedIssue = Validation.mapIssue(overloadValidation, overloaded);
type _OverloadMappedIssue = Assert<
  Equal<typeof overloadMappedIssue, Validation<number, number | string>>
>;
const overloadUnwrapped = Result.unwrapOrElse(overloadResult, overloaded);
type _OverloadUnwrapped = Assert<Equal<typeof overloadUnwrapped, number | string>>;
// @ts-expect-error an earlier overload may be the one that runs
export const overloadNarrowed: Option<string> = Option.map(overloadOption, overloaded);

declare const sequencedOverload: {
  (value: number): Option<1>;
  (value: unknown): Option<"any">;
};
const overloadSequenced = Option.andThen(overloadOption, sequencedOverload);
type _OverloadSequenced = Assert<Equal<typeof overloadSequenced, Option<1 | "any">>>;

declare const broadFunction: FunctionConstructor["prototype"];
// @ts-expect-error a value typed Function declares no call signature
Option.map(overloadOption, broadFunction);

// Package-wide inbound callback receiver neutrality (this: void) --------------

type ReceiverCtx = {
  readonly prefix: string;
};

function needCtxValue(this: ReceiverCtx, value: number): string {
  return `${this.prefix}:${value}`;
}

function needCtxError(this: ReceiverCtx, error: "err"): string {
  return `${this.prefix}:${error}`;
}

function needCtxResult(this: ReceiverCtx, value: number): Result<string, "next"> {
  return Result.ok(`${this.prefix}:${value}`);
}

function needCtxOption(this: ReceiverCtx, value: number): Option<string> {
  return Option.some(`${this.prefix}:${value}`);
}

function needCtxCaught(this: ReceiverCtx, caught: unknown): string {
  return `${this.prefix}:${String(caught)}`;
}

function needCtxNullary(this: ReceiverCtx): string {
  return this.prefix;
}

function needCtxPredicate(this: ReceiverCtx, value: number): boolean {
  return value > this.prefix.length;
}

function needCtxUndefined(this: undefined, value: number): string {
  return String(value);
}

declare const res: Result<number, "err">;
declare const opt: Option<number>;
declare const val: Validation<number, "err">;

// Result inbound callbacks reject receiver-dependent functions
// @ts-expect-error Result.map rejects callbacks requiring a receiver
Result.map(res, needCtxValue);
// @ts-expect-error Result.map rejects callbacks declaring this: undefined
Result.map(res, needCtxUndefined);
// @ts-expect-error Result.mapError rejects callbacks requiring a receiver
Result.mapError(res, needCtxError);
// @ts-expect-error Result.andThen rejects callbacks requiring a receiver
Result.andThen(res, needCtxResult);
// @ts-expect-error Result.orElse rejects callbacks requiring a receiver
Result.orElse(res, function (this: ReceiverCtx, _e: "err") {
  return Result.ok(this.prefix);
});
// @ts-expect-error Result.unwrapOrElse rejects callbacks requiring a receiver
Result.unwrapOrElse(res, needCtxError);
// @ts-expect-error Result.fromOption rejects callbacks requiring a receiver
Result.fromOption(opt, needCtxNullary);
// @ts-expect-error Result.attempt rejects receiver-requiring read thunk
Result.attempt(needCtxNullary, String);
// @ts-expect-error Result.attempt rejects receiver-requiring mapThrown
Result.attempt(() => 1, needCtxCaught);
// @ts-expect-error Result.attemptAsync rejects receiver-requiring read thunk
void Result.attemptAsync(async function (this: ReceiverCtx) {
  return this.prefix;
}, String);
void Result.attemptAsync(
  async () => 1,
  // @ts-expect-error Result.attemptAsync rejects receiver-requiring mapThrown
  function (this: ReceiverCtx, caught: unknown) {
    return `${this.prefix}:${String(caught)}`;
  },
);

// Option inbound callbacks reject receiver-dependent functions
// @ts-expect-error Option.map rejects callbacks requiring a receiver
Option.map(opt, needCtxValue);
// @ts-expect-error Option.andThen rejects callbacks requiring a receiver
Option.andThen(opt, needCtxOption);
// @ts-expect-error Option.orElse rejects callbacks requiring a receiver
Option.orElse(opt, function (this: ReceiverCtx) {
  return Option.some(this.prefix);
});
// @ts-expect-error Option.filter rejects callbacks requiring a receiver
Option.filter(opt, needCtxPredicate);
// @ts-expect-error Option.unwrapOrElse rejects callbacks requiring a receiver
Option.unwrapOrElse(opt, needCtxNullary);

// Validation inbound callbacks reject receiver-dependent functions
// @ts-expect-error Validation.map rejects callbacks requiring a receiver
Validation.map(val, needCtxValue);
// @ts-expect-error Validation.mapIssue rejects callbacks requiring a receiver
Validation.mapIssue(val, needCtxError);
// @ts-expect-error Validation.unwrapOrElse rejects callbacks requiring a receiver
Validation.unwrapOrElse(val, function (this: ReceiverCtx, issues) {
  return `${this.prefix}:${issues.length}`;
});
// @ts-expect-error Validation.fromOption rejects callbacks requiring a receiver
Validation.fromOption(opt, needCtxNullary);

// Identity & Evidence inbound callbacks reject receiver-dependent functions
const idKey: unique symbol = Symbol("CallbackId");
const factKey: unique symbol = Symbol("CallbackFact");

// @ts-expect-error Identity.number rejects receiver-requiring predicates
Identity.number(idKey, needCtxPredicate);
// @ts-expect-error Evidence.number rejects receiver-requiring predicates
Evidence.number(factKey, needCtxPredicate);

// Positive cases: receiver-neutral callbacks, unknown this, bind, built-ins,
// and outbound callables (dot calls + passing as callbacks) -------------------

function unknownThisTransform(this: unknown, value: number): string {
  return String(value);
}

const boundTransform = needCtxValue.bind({ prefix: "ok" });
const okUnknownThis = Result.map(res, unknownThisTransform);
const okBound = Result.map(res, boundTransform);
const okBuiltin = Result.map(res, String);
type _OkUnknownThis = Assert<Equal<typeof okUnknownThis, Result<string, "err">>>;
type _OkBound = Assert<Equal<typeof okBound, Result<string, "err">>>;
type _OkBuiltin = Assert<Equal<typeof okBuiltin, Result<string, "err">>>;

const Status = Vocabulary.define(["open", "closed"]);
const statusDotCall = Status.has("open");
const Order = Protocol.define([["open", "close", "closed"]] as const);
const orderAllowsDotCall = Order.allows("open", "close", "closed");
const orderTargetsDotCall = Order.targets("open", "close");
const MsgKey: unique symbol = Symbol("CallbackMsg");
const Msg = Variant.define(MsgKey, [
  ["ping", Variant.unit],
  ["say", Variant.payload<string>()],
]);
const msgUnitDot = Msg.make.ping();
const msgPayloadDot = Msg.make.say("hi");
const msgMatchedDot = Msg.match(msgPayloadDot, {
  ping: () => 0,
  say: (s) => s.length,
});
const TagId = Identity.string(idKey);
const NonEmpty = Evidence.string(factKey, (s) => s.length > 0);

declare const optUnknown: Option<unknown>;
const filteredByVocab = Option.filter(optUnknown, Status.has);
type _FilteredByVocab = Assert<
  Equal<typeof filteredByVocab, Option<"open" | "closed">>
>;

declare const optStr: Option<string>;
const mappedById = Option.map(optStr, TagId);
const mappedByEvidence = Option.map(optStr, NonEmpty);
const mappedByVariant = Option.map(optStr, Msg.make.say);
type _MappedById = Assert<
  Equal<typeof mappedById, Option<Identity.Value<typeof TagId>>>
>;
type _MappedByEvidence = Assert<
  Equal<typeof mappedByEvidence, Option<Evidence.Value<typeof NonEmpty> | undefined>>
>;

void statusDotCall;
void orderAllowsDotCall;
void orderTargetsDotCall;
void msgUnitDot;
void msgMatchedDot;
void mappedByVariant;
