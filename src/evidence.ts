import type { IsAny, SelawsTypeError } from "./internal/diagnostic.js";
import {
  isBigint,
  isBoolean,
  isNumber,
  isScalar,
  isString,
  isSymbol,
  type NarrowSymbolSet,
  type Scalar,
  type SingleName,
  type SingleSymbol,
} from "./internal/scalar.js";

export type { Scalar } from "./internal/scalar.js";

type EvidenceMarker = {
  readonly "~selaws.evidence": true;
};

/**
 * A stable fact established about a scalar value.
 *
 * Independent fact tokens occupy independent phantom properties, so evidence
 * composes while preserving existing identity and evidence on the same scalar.
 */
export type Evidence<T extends Scalar, Fact extends symbol> = T & EvidenceKey<Fact>;

type EvidenceKey<Fact extends symbol> = [Fact] extends [never]
  ? never
  : [Fact] extends [NarrowSymbolSet<Fact>]
    ? { readonly [Key in Fact]: EvidenceMarker }
    : never;

type LocalEvidenceToken<Key extends symbol> =
  IsAny<Key> extends true
    ? never
    : [Key] extends [SingleSymbol<Key>]
      ? unknown
      : SelawsTypeError<"Local evidence requires a single unique symbol token. Use evidence.shared.* for string contracts.">;

type SharedEvidenceContract<Name extends string> =
  IsAny<Name> extends true
    ? never
    : [Name] extends [SingleName<Name>]
      ? unknown
      : SelawsTypeError<"Shared evidence requires a single literal string contract (e.g. 'domain/NonEmpty@1'). Use evidence.* for symbol tokens.">;

type Establish<T extends Scalar, Fact extends symbol> = <Value extends T>(
  value: Value,
) => Evidence<Value, Fact>;

/**
 * Defines an owner-scoped formation boundary for one stable scalar fact.
 *
 * Supplies a private `establish` function to `build` while preserving any
 * existing Identity or Evidence on the same scalar.
 */
export function defineFact<T extends Scalar>() {
  return function define<const Fact extends symbol, Api>(
    token: Fact & LocalEvidenceToken<Fact>,
    build: (establish: Establish<T, Fact>) => Api,
  ): Api {
    if (typeof token !== "symbol") {
      throw new TypeError("Local evidence declarations require a symbol token.");
    }

    if (typeof build !== "function") {
      throw new TypeError("Evidence declaration builders must be functions.");
    }

    const establish = <Value extends T>(value: Value): Evidence<Value, Fact> => {
      if (!isScalar(value)) {
        throw new TypeError("Evidence establishment values must be scalars.");
      }

      return value as Evidence<Value, Fact>;
    };

    return build(establish);
  };
}

type SharedEvidence<T extends Scalar, Name extends string> = T & {
  readonly [Key in `~selaws.evidence:${Name}`]: true;
};

type Predicate<T> = (value: T) => boolean;

type EvidenceDeclarationProperty = "~selaws.evidence.declaration";

type LocalEvidenceDeclaration<T extends Scalar, Key extends symbol> = Readonly<{
  kind: "local";
  carrier: T;
  key: Key;
}>;

type SharedEvidenceDeclaration<T extends Scalar, Name extends string> = Readonly<{
  kind: "shared";
  carrier: T;
  name: Name;
}>;

type EvidenceDeclarationOf<Fact> = EvidenceDeclarationProperty extends keyof Fact
  ? Fact extends {
      readonly "~selaws.evidence.declaration"?: infer Declaration;
    }
    ? Exclude<Declaration, undefined>
    : never
  : never;

export interface LocalFact<T extends Scalar, Key extends symbol> {
  readonly "~selaws.evidence.declaration"?: LocalEvidenceDeclaration<T, Key>;
  <Value extends T>(value: Value): Evidence<Value, Key> | undefined;
  (value: unknown): Evidence<T, Key> | undefined;
}

export interface SharedFact<T extends Scalar, Name extends string> {
  readonly "~selaws.evidence.declaration"?: SharedEvidenceDeclaration<T, Name>;
  <Value extends T>(value: Value): SharedEvidence<Value, Name> | undefined;
  (value: unknown): SharedEvidence<T, Name> | undefined;
}

/**
 * Declares a local scalar fact owned by a caller `unique symbol` and predicate.
 * Preserves existing Identity/Evidence on the checked scalar; returns `undefined` on failure.
 */
type LocalFactFactory<T extends Scalar> = <const Key extends symbol>(
  key: Key & LocalEvidenceToken<Key>,
  predicate: Predicate<T>,
) => LocalFact<T, Key>;

/**
 * Declares a shared scalar fact using a literal string interoperability contract and predicate.
 */
type SharedFactFactory<T extends Scalar> = <const Name extends string>(
  contract: Name & SharedEvidenceContract<Name>,
  predicate: Predicate<T>,
) => SharedFact<T, Name>;

const makeFact =
  <T extends Scalar>(
    isCarrier: (value: unknown) => value is T,
    expectedTokenKind: "string" | "symbol",
  ) =>
  (token: unknown, predicate: Predicate<T>) => {
    if (typeof token !== expectedTokenKind) {
      throw new TypeError(
        expectedTokenKind === "symbol"
          ? "Local evidence declarations require a symbol token."
          : "Shared evidence declarations require a string contract.",
      );
    }

    if (typeof predicate !== "function") {
      throw new TypeError("Evidence predicates must be functions.");
    }

    return (value: unknown) =>
      isCarrier(value) && predicate(value) ? value : undefined;
  };

const localFactFactory = <T extends Scalar>(
  isCarrier: (value: unknown) => value is T,
): LocalFactFactory<T> =>
  makeFact(isCarrier, "symbol") as unknown as LocalFactFactory<T>;

const sharedFactFactory = <T extends Scalar>(
  isCarrier: (value: unknown) => value is T,
): SharedFactFactory<T> =>
  makeFact(isCarrier, "string") as unknown as SharedFactFactory<T>;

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
  define: typeof defineFact;
  number: LocalFactFactory<number>;
  shared: SharedEvidenceFacade;
  string: LocalFactFactory<string>;
  symbol: LocalFactFactory<symbol>;
}>;

const shared: SharedEvidenceFacade = Object.freeze({
  bigint: sharedFactFactory(isBigint),
  boolean: sharedFactFactory(isBoolean),
  number: sharedFactFactory(isNumber),
  string: sharedFactFactory(isString),
  symbol: sharedFactFactory(isSymbol),
});

/**
 * Stable scalar facts.
 *
 * Local factories require a caller-owned `unique symbol` token and predicate;
 * use `evidence.shared.*` for explicit cross-package string contracts.
 * Establishing a fact preserves existing Identity/Evidence on the same scalar,
 * while transformations producing a new scalar must re-establish facts.
 *
 * @example
 * ```ts
 * const nonEmptyKey: unique symbol = Symbol("NonEmpty");
 * const NonEmpty = evidence.string(nonEmptyKey, (s) => s.length > 0);
 * type NonEmptyString = evidence.Proven<typeof NonEmpty, string>;
 * ```
 */
export const evidence: EvidenceFacade = Object.freeze({
  bigint: localFactFactory(isBigint),
  boolean: localFactFactory(isBoolean),
  define: defineFact,
  number: localFactFactory(isNumber),
  shared,
  string: localFactFactory(isString),
  symbol: localFactFactory(isSymbol),
});

export namespace evidence {
  /** Applies an evidence declaration's fact type to an existing scalar value. */
  export type Proven<F, Value extends Scalar> =
    EvidenceDeclarationOf<F> extends infer Declaration
      ? Declaration extends LocalEvidenceDeclaration<infer T, infer Key>
        ? Value extends T
          ? Evidence<Value, Key>
          : never
        : Declaration extends SharedEvidenceDeclaration<infer T, infer Name>
          ? Value extends T
            ? SharedEvidence<Value, Name>
            : never
          : never
      : never;
}
