import type { IsAny, SelawsTypeError } from "./internal/diagnostic.js";
import type { Scalar, SingleName, SingleSymbol } from "./internal/scalar.js";

export type { Scalar } from "./internal/scalar.js";

/**
 * A scalar that belongs to one identity.
 *
 * `Id` is the declaration's `unique symbol` token type, or the literal string of
 * an explicitly shared contract. Every identity occupies the same phantom property,
 * so no value has two of them: distinct identities intersect to `never`.
 */
export type Identity<T extends Scalar, Id extends symbol | string> = T & {
  readonly "~selaws.identity": Id;
};

type LocalToken<Id extends symbol> =
  IsAny<Id> extends true
    ? never
    : [Id] extends [never]
      ? never
      : [Id] extends [SingleSymbol<Id>]
        ? unknown
        : SelawsTypeError<"Local identity requires a single unique symbol token. Use Identity.shared.* for string contracts.">;

type SharedContract<Id extends string> =
  IsAny<Id> extends true
    ? never
    : [Id] extends [never]
      ? never
      : [Id] extends [SingleName<Id>]
        ? unknown
        : SelawsTypeError<"Shared identity requires a single literal string contract (e.g. 'domain/UserId@1'). Use Identity.* for symbol tokens.">;

type Predicate<T> = (this: void, value: T) => boolean;

// A type guard narrows the declared carrier; any other predicate leaves it whole. The
// predicate alone decides, so an expected type cannot claim a guard that does not run.
// A guard for another identity leaves it whole too: no value has both, yet it accepts some.
type Guarded<T, P, Id> = { by: P } extends {
  by(this: void, value: unknown): value is infer Carrier;
}
  ? [P] extends [(this: void, value: infer Input) => boolean]
    ? [Exclude<T, Input>] extends [never]
      ? unknown extends Carrier
        ? T
        : [Identified<Carrier>] extends [{ readonly "~selaws.identity": Id }]
          ? [Carrier] extends [T]
            ? Carrier
            : Formed<T, Carrier>
          : T
      : T
    : T
  : T;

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

// The union members that have an identity. NoInfer<A | B> is one member and does not
// distribute, so each member is read out of it first.
type Identified<Value> = Value extends unknown
  ? [Value] extends [infer Whole | null]
    ? Extract<Whole, { readonly "~selaws.identity": unknown }>
    : never
  : never;

// unknown admits the input; forming a second identity would launder the first one.
// Inferring Whole keeps a type parameter unresolved; its constraint would admit it.
type Unidentified<Value, Id> = [Value] extends [infer Whole | null]
  ? [Identified<Whole>] extends [{ readonly "~selaws.identity": Id }]
    ? unknown
    : SelawsTypeError<"The input must not already have another identity, and a type parameter might. Pass it as its carrier type, such as string.">
  : never;

// Not a constraint on V: inference would drop a narrowed type parameter that fails it,
// and the parameter's own identity with it.
type Carried<T, V> = [V] extends [T]
  ? unknown
  : SelawsTypeError<"A total formation accepts only its carrier type. Declare a predicate to form from any input.">;

type Declared<Declaration> =
  IsAny<Declaration> extends true
    ? never
    : "~selaws.identity.declaration" extends keyof Declaration
      ? Extract<
          Declaration["~selaws.identity.declaration"],
          { readonly "~selaws.identity": unknown }
        >
      : never;

// Inferred, not indexed, so that it resolves in generic code.
type BrandOf<Declaration> = Declaration extends {
  readonly "~selaws.identity.declaration"?: {
    readonly "~selaws.identity": infer Brand;
  };
}
  ? Brand
  : never;

type LocalIdentityFactory<T extends Scalar> = {
  /** Declares a total formation: every value of the carrier is admitted. */
  <const Id extends symbol>(
    this: void,
    token: Id & LocalToken<Id>,
  ): Identity.Open<T, Id>;

  /** Declares a checked formation; `predicate` accepts by returning exactly `true`. */
  <const Id extends symbol, P extends Predicate<T>>(
    this: void,
    token: Id & LocalToken<Id>,
    predicate: P,
  ): Identity.Checked<Guarded<T, P, Id>, Id>;
};

type SharedIdentityFactory<T extends Scalar> = {
  /** Declares a total formation: every value of the carrier is admitted. */
  <const Id extends string>(
    this: void,
    contract: Id & SharedContract<Id>,
  ): Identity.Open<T, Id>;

  /** Declares a checked formation; `predicate` accepts by returning exactly `true`. */
  <const Id extends string, P extends Predicate<T>>(
    this: void,
    contract: Id & SharedContract<Id>,
    predicate: P,
  ): Identity.Checked<Guarded<T, P, Id>, Id>;
};

const formation =
  <T extends Scalar>(carrier: string, tokenKind: "string" | "symbol") =>
  (token: unknown, ...condition: readonly unknown[]) => {
    if (typeof token !== tokenKind) {
      throw new TypeError(
        tokenKind === "symbol"
          ? "Local identity declarations require a symbol token."
          : "Shared identity declarations require a string contract.",
      );
    }

    // Arity, not value: an explicitly passed undefined is a broken predicate.
    if (condition.length === 0) {
      return (value: unknown) => {
        if (typeof value !== carrier) {
          throw new TypeError(`Identity formation value must be a ${carrier}.`);
        }

        return value;
      };
    }

    const predicate = condition[0];

    if (typeof predicate !== "function") {
      throw new TypeError("Identity predicates must be functions.");
    }

    const accepts = predicate as (this: void, value: T) => unknown;

    return (value: unknown) =>
      typeof value === carrier && accepts(value as T) === true ? value : undefined;
  };

const local = <T extends Scalar>(carrier: string): LocalIdentityFactory<T> =>
  formation<T>(carrier, "symbol") as unknown as LocalIdentityFactory<T>;

const contract = <T extends Scalar>(carrier: string): SharedIdentityFactory<T> =>
  formation<T>(carrier, "string") as unknown as SharedIdentityFactory<T>;

type SharedIdentityFacade = Readonly<{
  bigint: SharedIdentityFactory<bigint>;
  boolean: SharedIdentityFactory<boolean>;
  number: SharedIdentityFactory<number>;
  string: SharedIdentityFactory<string>;
  symbol: SharedIdentityFactory<symbol>;
}>;

type IdentityFacade = Readonly<{
  bigint: LocalIdentityFactory<bigint>;
  boolean: LocalIdentityFactory<boolean>;
  number: LocalIdentityFactory<number>;
  shared: SharedIdentityFacade;
  string: LocalIdentityFactory<string>;
  symbol: LocalIdentityFactory<symbol>;
}>;

/**
 * Scalar identity formation.
 *
 * Local factories (`Identity.string`, etc.) require a caller-owned `unique symbol`
 * token; use `Identity.shared.*` for explicit cross-package string contracts.
 * Without a predicate, formation is total on its carrier; with one, it accepts any
 * input and returns `undefined` on rejection. The original primitive is returned.
 *
 * @example
 * ```ts
 * const userIdKey: unique symbol = Symbol("UserId");
 * const UserId = Identity.string(userIdKey);
 * type UserId = Identity.Value<typeof UserId>;
 * ```
 */
export const Identity: IdentityFacade = Object.freeze({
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

export namespace Identity {
  // One call signature each: with overloads, assignability erases type parameters to
  // any and would admit a checked formation where an open one is required.
  /** Total formation: accepts exactly its carrier; a violated carrier type throws. */
  export type Open<T extends Scalar, Id extends symbol | string> = {
    readonly "~selaws.identity.declaration"?: Identity<T, Id>;
    // A wider carrier would promise a total formation of values that throw.
    readonly "~selaws.identity.carrier"?: (this: void, carrier: T) => void;
    <const V>(
      this: void,
      value: V & Carried<T, V> & Unidentified<V, Id>,
    ): Identity<Formed<T, V>, Id>;
  };

  /** Partial formation: accepts any input; a rejected input is `undefined`. */
  export type Checked<T extends Scalar, Id extends symbol | string> = {
    readonly "~selaws.identity.declaration"?: Identity<T, Id>;
    <const V>(
      this: void,
      value: V & Unidentified<V, Id>,
    ): Identity<Formed<T, V>, Id> | undefined;
  };

  // The intersection repeats the brand to form a new type, which keeps the user's alias:
  // a consumer's declarations and error messages name it instead of the private token.
  /** The identity-bearing scalar formed by an identity declaration. */
  export type Value<Declaration> = Declared<Declaration> & {
    readonly "~selaws.identity": BrandOf<Declaration>;
  };
}
