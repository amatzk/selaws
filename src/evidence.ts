import type { IsAny, SelawsTypeError } from "./internal/diagnostic.js";
import type { Scalar, SingleName, SingleSymbol } from "./internal/scalar.js";

export type { Scalar } from "./internal/scalar.js";

/**
 * A scalar about which stable facts are established.
 *
 * `Id` is a fact's `unique symbol` token type, or the literal string of an
 * explicitly shared contract. A scalar carries the set of its facts, so
 * intersecting two Evidence types states both.
 */
export type Evidence<T extends Scalar, Id extends symbol | string> = T & {
  readonly "~selaws.evidence": Required<Record<Id, true>>;
};

type LocalToken<Id extends symbol> =
  IsAny<Id> extends true
    ? never
    : [Id] extends [never]
      ? never
      : [Id] extends [SingleSymbol<Id>]
        ? unknown
        : SelawsTypeError<"Local evidence requires a single unique symbol token. Use Evidence.shared.* for string contracts.">;

type SharedContract<Id extends string> =
  IsAny<Id> extends true
    ? never
    : [Id] extends [never]
      ? never
      : [Id] extends [SingleName<Id>]
        ? unknown
        : SelawsTypeError<"Shared evidence requires a single literal string contract (e.g. 'domain/NonEmpty@1'). Use Evidence.* for symbol tokens.">;

type Predicate<T> = (this: void, value: T) => boolean;

// A type guard narrows the declared carrier; any other predicate leaves it whole. The
// predicate alone decides, so an expected type cannot claim a guard that does not run.
type Guarded<T, P> = { by: P } extends {
  by(this: void, value: unknown): value is infer Carrier;
}
  ? [P] extends [(this: void, value: infer Input) => boolean]
    ? [Exclude<T, Input>] extends [never]
      ? unknown extends Carrier
        ? T
        : [Carrier] extends [T]
          ? Carrier
          : Formed<T, Carrier>
      : T
    : T
  : T;

// An any condition may be a predicate, so it must select the checked signature.
type AssertedTrue<Asserted> = IsAny<Asserted> extends true ? never : unknown;

/**
 * The part of an input type `V` that is a `T`, or `T` itself for any and unknown.
 *
 * While `V` is generic every branch still implies `V` (a conditional's true branch
 * constrains its checked type), so generic callers keep their input type. An input
 * already within `T` is returned as itself, which keeps its alias nameable in emit.
 */
type Formed<T, V> = [T] extends [V]
  ? unknown extends V
    ? T
    : Extract<T, V>
  : [V] extends [T]
    ? V
    : (T & V) | Extract<V, T> | Extract<T, V>;

type Declared<Declaration> =
  IsAny<Declaration> extends true
    ? never
    : "~selaws.evidence.declaration" extends keyof Declaration
      ? Extract<
          Declaration["~selaws.evidence.declaration"],
          { readonly "~selaws.evidence": unknown }
        >
      : never;

// Inferred, not indexed, so that it resolves in generic code.
type BrandOf<Declaration> = Declaration extends {
  readonly "~selaws.evidence.declaration"?: {
    readonly "~selaws.evidence": infer Brand;
  };
}
  ? Brand
  : never;

type LocalFactFactory<T extends Scalar> = {
  /** Declares an establishment owned by the caller, who has established the fact. */
  <const Id extends symbol, Asserted extends true>(
    this: void,
    token: Id & LocalToken<Id>,
    asserted: Asserted & AssertedTrue<Asserted>,
  ): Evidence.Open<T, Id>;

  /** Declares a checked fact; `predicate` establishes it by returning exactly `true`. */
  <const Id extends symbol, P extends Predicate<T>>(
    this: void,
    token: Id & LocalToken<Id>,
    predicate: P,
  ): Evidence.Checked<Guarded<T, P>, Id>;
};

type SharedFactFactory<T extends Scalar> = {
  /** Declares an establishment owned by the caller, who has established the fact. */
  <const Id extends string, Asserted extends true>(
    this: void,
    contract: Id & SharedContract<Id>,
    asserted: Asserted & AssertedTrue<Asserted>,
  ): Evidence.Open<T, Id>;

  /** Declares a checked fact; `predicate` establishes it by returning exactly `true`. */
  <const Id extends string, P extends Predicate<T>>(
    this: void,
    contract: Id & SharedContract<Id>,
    predicate: P,
  ): Evidence.Checked<Guarded<T, P>, Id>;
};

const formation =
  (carrier: string, tokenKind: "string" | "symbol") =>
  (token: unknown, predicate: unknown) => {
    if (typeof token !== tokenKind) {
      throw new TypeError(
        tokenKind === "symbol"
          ? "Local evidence declarations require a symbol token."
          : "Shared evidence declarations require a string contract.",
      );
    }

    // The literal true is the owner asserting the fact in place of a predicate.
    if (predicate === true) {
      return (value: unknown) => {
        if (typeof value !== carrier) {
          throw new TypeError(`Evidence establishment value must be a ${carrier}.`);
        }

        return value;
      };
    }

    if (typeof predicate !== "function") {
      throw new TypeError("Evidence predicates must be functions.");
    }

    return (value: unknown) =>
      typeof value === carrier && predicate(value) === true ? value : undefined;
  };

const local = <T extends Scalar>(carrier: string): LocalFactFactory<T> =>
  formation(carrier, "symbol") as unknown as LocalFactFactory<T>;

const contract = <T extends Scalar>(carrier: string): SharedFactFactory<T> =>
  formation(carrier, "string") as unknown as SharedFactFactory<T>;

type SharedEvidenceFacade = Readonly<{
  bigint: SharedFactFactory<bigint>;
  boolean: SharedFactFactory<boolean>;
  number: SharedFactFactory<number>;
  string: SharedFactFactory<string>;
  symbol: SharedFactFactory<symbol>;
}>;

type EvidenceFacade = Readonly<{
  bigint: LocalFactFactory<bigint>;
  boolean: LocalFactFactory<boolean>;
  number: LocalFactFactory<number>;
  shared: SharedEvidenceFacade;
  string: LocalFactFactory<string>;
  symbol: LocalFactFactory<symbol>;
}>;

/**
 * Stable scalar facts.
 *
 * Local factories require a caller-owned `unique symbol` token and a predicate;
 * use `Evidence.shared.*` for explicit cross-package string contracts. Passing
 * `true` instead of a predicate yields the owner's own establishment operation;
 * keep that one private to the declaring module.
 *
 * @example
 * ```ts
 * const nonEmptyKey: unique symbol = Symbol("NonEmpty");
 * const NonEmpty = Evidence.string(nonEmptyKey, (s) => s.length > 0);
 * type NonEmpty = Evidence.Value<typeof NonEmpty>;
 * ```
 */
export const Evidence: EvidenceFacade = Object.freeze({
  bigint: local<bigint>("bigint"),
  boolean: local<boolean>("boolean"),
  number: local<number>("number"),
  shared: Object.freeze({
    bigint: contract<bigint>("bigint"),
    boolean: contract<boolean>("boolean"),
    number: contract<number>("number"),
    string: contract<string>("string"),
    symbol: contract<symbol>("symbol"),
  }),
  string: local<string>("string"),
  symbol: local<symbol>("symbol"),
});

export namespace Evidence {
  // One call signature each: with overloads, assignability erases type parameters to
  // any and would admit a checked formation where an open one is required.
  /** Total formation: accepts exactly its carrier; a violated carrier type throws. */
  export type Open<T extends Scalar, Id extends symbol | string> = {
    readonly "~selaws.evidence.declaration"?: Evidence<T, Id>;
    // A wider carrier would promise a total formation of values that throw.
    readonly "~selaws.evidence.carrier"?: (this: void, carrier: T) => void;
    <const V extends T>(this: void, value: V): Evidence<Formed<T, V>, Id>;
  };

  /** Partial formation: accepts any input; a rejected input is `undefined`. */
  export type Checked<T extends Scalar, Id extends symbol | string> = {
    readonly "~selaws.evidence.declaration"?: Evidence<T, Id>;
    <const V>(this: void, value: V): Evidence<Formed<T, V>, Id> | undefined;
  };

  // The intersection repeats the brand to form a new type, which keeps the user's alias:
  // a consumer's declarations and error messages name it instead of the private token.
  /**
   * The evidence-bearing scalar produced by an evidence declaration. Intersect it
   * with an existing scalar type to state the fact about that type.
   */
  export type Value<Declaration> = Declared<Declaration> & {
    readonly "~selaws.evidence": BrandOf<Declaration>;
  };
}
