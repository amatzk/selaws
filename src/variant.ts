import type { CallbackResult } from "./internal/callback.js";
import type { IsAny, SelawsTypeError } from "./internal/diagnostic.js";
import { ownMatchHandler } from "./internal/match.js";
import type {
  IsMutableArray,
  IsUnion,
  SingleName,
  SingleSymbol,
  Token,
} from "./internal/scalar.js";

export type UnitSpec = symbol & {
  readonly "~selaws.variant.case": "unit";
};

export type PayloadSpec<T> = symbol & {
  readonly "~selaws.variant.case": "payload";
  readonly "~selaws.variant.payload": T;
};

type CaseSpec = UnitSpec | PayloadSpec<unknown>;
type CaseSpecs = Readonly<Record<string, CaseSpec>>;
type CaseEntry = readonly [name: string, spec: CaseSpec];

type EntryName<Entry> = Entry extends readonly [infer Name extends string, CaseSpec]
  ? Name
  : never;

type EntrySpec<Entry> = Entry extends readonly [string, infer Spec extends CaseSpec]
  ? Spec
  : never;

type InvalidCaseEntry<Entries extends readonly CaseEntry[]> = {
  [Index in keyof Entries]: Entries[Index] extends readonly [
    infer Name extends string,
    infer Spec extends CaseSpec,
  ]
    ? [Name] extends [SingleName<Name>]
      ? [Spec] extends [UnitSpec]
        ? never
        : [Spec] extends [PayloadSpec<unknown>]
          ? never
          : Index
      : Index
    : Index;
}[number];

type DuplicateCaseNameTail<
  Entries extends readonly CaseEntry[],
  Seen extends string,
> = Entries extends readonly [
  infer Head extends CaseEntry,
  ...infer Tail extends readonly CaseEntry[],
]
  ? EntryName<Head> extends Seen
    ? EntryName<Head>
    : DuplicateCaseNameTail<Tail, Seen | EntryName<Head>>
  : never;

type DuplicateCaseName<
  Entries extends readonly CaseEntry[],
  Seen extends string = never,
> = Entries extends readonly [
  infer Entry0 extends CaseEntry,
  infer Entry1 extends CaseEntry,
  infer Entry2 extends CaseEntry,
  infer Entry3 extends CaseEntry,
  infer Entry4 extends CaseEntry,
  infer Entry5 extends CaseEntry,
  infer Entry6 extends CaseEntry,
  infer Entry7 extends CaseEntry,
  infer Entry8 extends CaseEntry,
  infer Entry9 extends CaseEntry,
  ...infer Tail extends readonly CaseEntry[],
]
  ? EntryName<Entry0> extends Seen
    ? EntryName<Entry0>
    : EntryName<Entry1> extends Seen | EntryName<Entry0>
      ? EntryName<Entry1>
      : EntryName<Entry2> extends Seen | EntryName<Entry0> | EntryName<Entry1>
        ? EntryName<Entry2>
        : EntryName<Entry3> extends
              | Seen
              | EntryName<Entry0>
              | EntryName<Entry1>
              | EntryName<Entry2>
          ? EntryName<Entry3>
          : EntryName<Entry4> extends
                | Seen
                | EntryName<Entry0>
                | EntryName<Entry1>
                | EntryName<Entry2>
                | EntryName<Entry3>
            ? EntryName<Entry4>
            : EntryName<Entry5> extends
                  | Seen
                  | EntryName<Entry0>
                  | EntryName<Entry1>
                  | EntryName<Entry2>
                  | EntryName<Entry3>
                  | EntryName<Entry4>
              ? EntryName<Entry5>
              : EntryName<Entry6> extends
                    | Seen
                    | EntryName<Entry0>
                    | EntryName<Entry1>
                    | EntryName<Entry2>
                    | EntryName<Entry3>
                    | EntryName<Entry4>
                    | EntryName<Entry5>
                ? EntryName<Entry6>
                : EntryName<Entry7> extends
                      | Seen
                      | EntryName<Entry0>
                      | EntryName<Entry1>
                      | EntryName<Entry2>
                      | EntryName<Entry3>
                      | EntryName<Entry4>
                      | EntryName<Entry5>
                      | EntryName<Entry6>
                  ? EntryName<Entry7>
                  : EntryName<Entry8> extends
                        | Seen
                        | EntryName<Entry0>
                        | EntryName<Entry1>
                        | EntryName<Entry2>
                        | EntryName<Entry3>
                        | EntryName<Entry4>
                        | EntryName<Entry5>
                        | EntryName<Entry6>
                        | EntryName<Entry7>
                    ? EntryName<Entry8>
                    : EntryName<Entry9> extends
                          | Seen
                          | EntryName<Entry0>
                          | EntryName<Entry1>
                          | EntryName<Entry2>
                          | EntryName<Entry3>
                          | EntryName<Entry4>
                          | EntryName<Entry5>
                          | EntryName<Entry6>
                          | EntryName<Entry7>
                          | EntryName<Entry8>
                      ? EntryName<Entry9>
                      : DuplicateCaseName<
                          Tail,
                          | Seen
                          | EntryName<Entry0>
                          | EntryName<Entry1>
                          | EntryName<Entry2>
                          | EntryName<Entry3>
                          | EntryName<Entry4>
                          | EntryName<Entry5>
                          | EntryName<Entry6>
                          | EntryName<Entry7>
                          | EntryName<Entry8>
                          | EntryName<Entry9>
                        >
  : DuplicateCaseNameTail<Entries, Seen>;

type LocalVariantToken<TokenValue extends symbol> =
  IsAny<TokenValue> extends true
    ? never
    : [TokenValue] extends [SingleSymbol<TokenValue>]
      ? unknown
      : SelawsTypeError<"Variant.define() requires a single unique symbol token. Use Variant.shared() for string contracts or Variant.structural() for unbranded unions.">;

type SharedVariantContract<Name extends string> =
  IsAny<Name> extends true
    ? never
    : [Name] extends [SingleName<Name>]
      ? unknown
      : SelawsTypeError<"Variant.shared() requires a single literal string contract (e.g. 'domain/Event@1'). Use Variant.define() for local symbol tokens.">;

type ClosedCaseEntries<Entries extends readonly CaseEntry[]> =
  IsAny<Entries> extends true
    ? never
    : true extends IsUnion<Entries>
      ? SelawsTypeError<"Variant declarations require a single exact tuple of [name, spec] entries, not a union.">
      : true extends IsMutableArray<Entries>
        ? SelawsTypeError<"Variant declarations require a readonly outer tuple of [name, spec] entries (use 'as const' for prebuilt arrays).">
        : true extends IsMutableArray<Entries[number]>
          ? SelawsTypeError<"Variant declarations require readonly [name, spec] pairs (use 'as const' for prebuilt entries).">
          : number extends Entries["length"]
            ? SelawsTypeError<"Variant declarations require a finite readonly tuple of [name, spec] pairs (not a plain object or open-length array).">
            : [InvalidCaseEntry<Entries>] extends [never]
              ? [DuplicateCaseName<Entries>] extends [never]
                ? unknown
                : SelawsTypeError<"Variant case names must be unique.">
              : SelawsTypeError<"Variant case entries must be [literalStringName, Variant.unit | Variant.payload<T>()] pairs (no unions, templates, enums, or mixed unit/payload specs).">;

type CaseSpecsFromEntries<Entries extends readonly CaseEntry[]> = Readonly<{
  [Entry in Entries[number] as EntryName<Entry>]: EntrySpec<Entry>;
}>;

type CaseName<Specs extends CaseSpecs> = Extract<keyof Specs, string>;

type PayloadOf<Spec> = Spec extends PayloadSpec<infer T> ? T : never;

type CaseSignature<Spec extends CaseSpec> = Spec extends UnitSpec
  ? Readonly<{ kind: "unit" }>
  : Spec extends PayloadSpec<infer T>
    ? Readonly<{ kind: "payload"; payload: T }>
    : never;

type FamilySignature<Specs extends CaseSpecs> = {
  readonly [K in keyof Specs]: CaseSignature<Specs[K]>;
};

type VariantMarker<Specs extends CaseSpecs> = Readonly<{
  "~selaws.variant": true;
  cases: FamilySignature<Specs>;
  names: (name: keyof Specs) => keyof Specs;
  signature: (signature: FamilySignature<Specs>) => FamilySignature<Specs>;
}>;

type FamilyIdentity = Token | null;

type FamilyBrand<
  TokenValue extends FamilyIdentity,
  Specs extends CaseSpecs,
> = TokenValue extends string
  ? {
      readonly [K in `~selaws.variant:${TokenValue}`]: VariantMarker<Specs>;
    }
  : TokenValue extends symbol
    ? {
        readonly [K in TokenValue]: VariantMarker<Specs>;
      }
    : unknown;

export type UnitCase<
  TokenValue extends FamilyIdentity,
  Specs extends CaseSpecs,
  Name extends CaseName<Specs>,
> = Readonly<{
  tag: Name;
}> &
  FamilyBrand<TokenValue, Specs>;

export type PayloadCase<
  TokenValue extends FamilyIdentity,
  Specs extends CaseSpecs,
  Name extends CaseName<Specs>,
  Payload,
> = Readonly<{
  tag: Name;
  value: Payload;
}> &
  FamilyBrand<TokenValue, Specs>;

type RawVariantValue<
  Specs extends CaseSpecs,
  Name extends CaseName<Specs> = CaseName<Specs>,
> =
  Name extends CaseName<Specs>
    ? Specs[Name] extends UnitSpec
      ? Readonly<{ tag: Name }>
      : Readonly<{
          tag: Name;
          value: PayloadOf<Specs[Name]>;
        }>
    : never;

type VariantValue<
  TokenValue extends FamilyIdentity,
  Specs extends CaseSpecs,
  Name extends CaseName<Specs> = CaseName<Specs>,
> = RawVariantValue<Specs, Name> & FamilyBrand<TokenValue, Specs>;

type Constructors<
  TokenValue extends FamilyIdentity,
  Specs extends CaseSpecs,
> = Readonly<{
  [Name in CaseName<Specs>]: Specs[Name] extends UnitSpec
    ? () => UnitCase<TokenValue, Specs, Name>
    : <Value extends PayloadOf<Specs[Name]>>(
        value: Value,
      ) => PayloadCase<TokenValue, Specs, Name, Value>;
}>;

type Matchers<Specs extends CaseSpecs> = Readonly<{
  [Name in CaseName<Specs>]: Specs[Name] extends UnitSpec
    ? (this: void) => unknown
    : (this: void, value: PayloadOf<Specs[Name]>) => unknown;
}>;

type MatchResult<
  Specs extends CaseSpecs,
  Handlers extends Matchers<Specs>,
> = CallbackResult<Handlers[CaseName<Specs>]>;

type HandlerKeys<Handlers> = Handlers extends unknown ? keyof Handlers : never;
type ExactHandlerKeys<Handlers, Name extends PropertyKey> =
  IsAny<Handlers> extends true
    ? never
    : [Exclude<Name, keyof Handlers> | Exclude<HandlerKeys<Handlers>, Name>] extends [
          never,
        ]
      ? unknown
      : SelawsTypeError<"Variant.match() handlers must have exactly the declared case keys (no undeclared keys).">;

type VariantFamilyDeclaration<
  TokenValue extends FamilyIdentity,
  Specs extends CaseSpecs,
> = Readonly<{
  token: TokenValue;
  specs: Specs;
}>;

type VariantFamilyDeclarationProperty = "~selaws.variant.family";

type VariantFamilyDeclarationOf<Family> =
  VariantFamilyDeclarationProperty extends keyof Family
    ? Family extends {
        readonly "~selaws.variant.family"?: infer Declaration;
      }
      ? Exclude<Declaration, undefined>
      : never
    : never;

/** Named public family contract; keeps consumer declaration emit portable. */
export interface VariantFamily<
  TokenValue extends FamilyIdentity,
  Specs extends CaseSpecs,
> {
  readonly "~selaws.variant.family"?: VariantFamilyDeclaration<TokenValue, Specs>;
  readonly tags: [CaseName<Specs>] extends [never]
    ? readonly []
    : readonly [CaseName<Specs>, ...CaseName<Specs>[]];
  readonly make: Constructors<TokenValue, Specs>;
  /**
   * Eliminates this family under the shared Match law.
   * Requires an explicit own data-function handler for every declared case
   * and rejects undeclared handler keys (including on prebuilt objects).
   */
  readonly match: <const Handlers extends Matchers<Specs>>(
    value: VariantValue<TokenValue, Specs>,
    handlers: Handlers & NoInfer<ExactHandlerKeys<Handlers, CaseName<Specs>>>,
  ) => MatchResult<Specs, Handlers>;
}

/** Extracts the closed value union produced by one Variant family declaration. */
export type Variant<Family> =
  VariantFamilyDeclarationOf<Family> extends infer Declaration
    ? Declaration extends VariantFamilyDeclaration<infer TokenValue, infer Specs>
      ? VariantValue<TokenValue, Specs>
      : never
    : never;

const unitSpec = Symbol.for("selaws.variant.unit") as UnitSpec;
const payloadSpec = Symbol.for("selaws.variant.payload") as PayloadSpec<unknown>;

/** Declares one nullary Variant case. */
export const unit: UnitSpec = unitSpec;

/** Declares one Variant case carrying a payload of T. */
export const payload = <T>(): PayloadSpec<T> => payloadSpec as PayloadSpec<T>;

type RuntimeKind = "unit" | "payload";

const createFamily = <
  TokenValue extends FamilyIdentity,
  Entries extends readonly CaseEntry[],
>(
  token: TokenValue,
  entries: Entries,
): VariantFamily<TokenValue, CaseSpecsFromEntries<Entries>> => {
  void token;

  if (!Array.isArray(entries)) {
    throw new TypeError("Variant case declarations must be arrays.");
  }

  const length = entries.length;
  const kinds = new Map<string, RuntimeKind>();
  const constructors: Record<string, unknown> = {};

  for (let index = 0; index < length; index += 1) {
    if (!Object.hasOwn(entries, index)) {
      throw new TypeError("Variant case declarations must contain own case entries.");
    }

    const entry = entries[index] as unknown;

    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      !Object.hasOwn(entry, 0) ||
      !Object.hasOwn(entry, 1)
    ) {
      throw new TypeError("Variant cases must be own [name, spec] pairs.");
    }

    const name = entry[0];
    const spec = entry[1];

    if (typeof name !== "string") {
      throw new TypeError("Variant case names must be strings.");
    }

    if (kinds.has(name)) {
      throw new TypeError("Variant case names must be unique.");
    }

    if (spec === unitSpec) {
      kinds.set(name, "unit");
      Object.defineProperty(constructors, name, {
        configurable: false,
        enumerable: true,
        value: () => ({ tag: name }),
        writable: false,
      });
      continue;
    }

    if (spec === payloadSpec) {
      kinds.set(name, "payload");
      Object.defineProperty(constructors, name, {
        configurable: false,
        enumerable: true,
        value: (value: unknown) => ({ tag: name, value }),
        writable: false,
      });
      continue;
    }

    throw new TypeError(
      "Variant cases must be declared with Variant.unit or Variant.payload().",
    );
  }

  Object.freeze(constructors);

  const family: VariantFamily<TokenValue, CaseSpecsFromEntries<Entries>> = {
    tags: Object.freeze([...kinds.keys()]) as VariantFamily<
      TokenValue,
      CaseSpecsFromEntries<Entries>
    >["tags"],
    make: constructors as Constructors<TokenValue, CaseSpecsFromEntries<Entries>>,
    match<const Handlers extends Matchers<CaseSpecsFromEntries<Entries>>>(
      value: VariantValue<TokenValue, CaseSpecsFromEntries<Entries>>,
      handlers: Handlers,
    ): MatchResult<CaseSpecsFromEntries<Entries>, Handlers> {
      if (
        value === null ||
        (typeof value !== "object" && typeof value !== "function")
      ) {
        throw new TypeError("Variant values must be tagged objects.");
      }

      const tagDescriptor = Object.getOwnPropertyDescriptor(value, "tag");
      const tag =
        tagDescriptor !== undefined && Object.hasOwn(tagDescriptor, "value")
          ? tagDescriptor.value
          : undefined;

      if (typeof tag !== "string") {
        throw new TypeError("Variant values must provide an own data tag.");
      }

      const kind = kinds.get(tag);

      if (kind === undefined) {
        throw new TypeError("Variant value has an undeclared case tag.");
      }

      const handler = ownMatchHandler<(this: void, value?: unknown) => unknown>(
        handlers,
        tag,
      );

      if (kind === "unit") {
        return handler() as MatchResult<CaseSpecsFromEntries<Entries>, Handlers>;
      }

      const valueDescriptor = Object.getOwnPropertyDescriptor(value, "value");
      if (valueDescriptor === undefined || !Object.hasOwn(valueDescriptor, "value")) {
        throw new TypeError("Variant payload cases must provide an own data value.");
      }

      return handler(valueDescriptor.value) as MatchResult<
        CaseSpecsFromEntries<Entries>,
        Handlers
      >;
    },
  };

  return Object.freeze(family);
};

/**
 * Defines one declaration-owned closed Variant family from a caller `unique symbol`
 * and a finite readonly tuple of `[caseName, Variant.unit | Variant.payload<T>()]` pairs.
 *
 * Values are plain `{ tag }` or `{ tag, value }` objects. Use `Variant.shared()`
 * for cross-package string contracts or `Variant.structural()` for unbranded unions.
 *
 * @example
 * ```ts
 * const msgKey: unique symbol = Symbol("Message");
 * const Message = Variant.define(msgKey, [
 *   ["quit", Variant.unit],
 *   ["write", Variant.payload<string>()],
 * ]);
 * type Message = Variant.Value<typeof Message>;
 * ```
 */
export const define = <
  const TokenValue extends symbol,
  const Entries extends readonly CaseEntry[],
>(
  token: TokenValue & LocalVariantToken<TokenValue>,
  entries: Entries & ClosedCaseEntries<Entries>,
): VariantFamily<TokenValue, CaseSpecsFromEntries<Entries>> => {
  if (typeof token !== "symbol") {
    throw new TypeError("Local Variant declarations require a symbol token.");
  }

  return createFamily<TokenValue, Entries>(token, entries);
};

/**
 * Defines one intentionally shared Variant family contract. Values carry the
 * structural phantom key of the literal string contract, so independent
 * declarations are compatible only when the contract and exact case signatures match.
 */
export const shared = <
  const Name extends string,
  const Entries extends readonly CaseEntry[],
>(
  contract: Name & SharedVariantContract<Name>,
  entries: Entries & ClosedCaseEntries<Entries>,
): VariantFamily<Name, CaseSpecsFromEntries<Entries>> => {
  if (typeof contract !== "string") {
    throw new TypeError("Shared Variant declarations require a string contract.");
  }

  return createFamily<Name, Entries>(contract, entries);
};

/**
 * Defines a closed case vocabulary with intentional structural value compatibility
 * (no nominal brand). Plain `{ tag }` / `{ tag, value }` literals remain assignable.
 */
export const structural = <const Entries extends readonly CaseEntry[]>(
  entries: Entries & ClosedCaseEntries<Entries>,
): VariantFamily<null, CaseSpecsFromEntries<Entries>> =>
  createFamily<null, Entries>(null, entries);

type VariantFacade = Readonly<{
  define: typeof define;
  payload: typeof payload;
  shared: typeof shared;
  structural: typeof structural;
  unit: typeof unit;
}>;

/** Closed labeled alternatives with explicit local or shared family identity. */
export const Variant: VariantFacade = Object.freeze({
  define,
  payload,
  shared,
  structural,
  unit,
});

export namespace Variant {
  /** Extracts the closed value union produced by one Variant family. */
  export type Value<Family> = import("./variant.js").Variant<Family>;

  /** Extracts one named case from an exported Variant value union. */
  export type Case<
    Value extends Readonly<{ tag: string }>,
    Name extends Value["tag"],
  > = Extract<Value, Readonly<{ tag: Name }>>;
}
