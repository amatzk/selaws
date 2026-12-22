import type { IsAny, SelawsTypeError } from "./internal/diagnostic.js";
import type {
  IsMutableArray,
  IsUnion,
  SingleName,
  SingleSymbol,
  Token,
} from "./internal/scalar.js";
import { Vocabulary } from "./vocabulary.js";

// Unexported here so that consumer declarations inline it instead of naming a private module.
type Same<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

// Beside inferred signatures in a condition, it settles the condition at once. A generic
// function passed inside generic code cannot be instantiated later.
type AnyCallback = (...args: never) => unknown;

// Every member of a union of callbacks, because inference may settle on one; never for one callback.
type UnionResult<Callback, Member = Callback> = Member extends
  | ((...args: never) => infer R)
  | AnyCallback
  ? Same<Callback, Member> extends true
    ? never
    : R
  : never;

/**
 * The returns that inference drops from a callback; never for one signature.
 *
 * Inference reads only the last overload, while a call may select an earlier
 * one. Missing overloads repeat the first, so equal slots mean one signature and
 * a distinct second slot means earlier overloads may be out of view.
 */
type OverloadResult<Callback, Sole = UnionResult<Callback>> = Callback extends
  | {
      (...args: infer A1): infer R1;
      (...args: infer A2): infer R2;
      (...args: infer A3): infer R3;
      (...args: infer A4): infer R4;
      (...args: infer A5): infer R5;
      (...args: infer A6): infer R6;
      (...args: infer A7): infer R7;
      (...args: infer A8): infer R8;
    }
  | AnyCallback
  ? Same<
      [A1, A2, A3, A4, A5, A6, A7, R1, R2, R3, R4, R5, R6, R7],
      [A8, A8, A8, A8, A8, A8, A8, R8, R8, R8, R8, R8, R8, R8]
    > extends true
    ? Sole
    : Same<[A1, R1], [A2, R2]> extends true
      ? R1 | R2 | R3 | R4 | R5 | R6 | R7 | R8
      : unknown
  : never;

type CaseSpec = Variant.UnitSpec | Variant.PayloadSpec<unknown>;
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
    ? [Name] extends [never]
      ? Index
      : [Name] extends [SingleName<Name>]
        ? IsAny<Spec> extends true
          ? Index
          : [Spec] extends [never]
            ? Index
            : [Spec] extends [Variant.UnitSpec]
              ? never
              : [Spec] extends [Variant.PayloadSpec<unknown>]
                ? never
                : Index
        : Index
    : Index;
}[number];

type CaseNamePositions<Entries extends readonly CaseEntry[]> = {
  [Index in keyof Entries as Index extends `${number}`
    ? EntryName<Entries[Index]>
    : never]: Index;
};

// Each position must be the only position recorded for its case name.
type DuplicateCaseName<
  Entries extends readonly CaseEntry[],
  Positions extends Readonly<Record<string, unknown>> = CaseNamePositions<Entries>,
> = {
  [Index in keyof Entries]: Index extends `${number}`
    ? [Positions[EntryName<Entries[Index]>]] extends [Index]
      ? never
      : Index
    : never;
}[number];

type LocalVariantToken<TokenValue extends symbol> =
  IsAny<TokenValue> extends true
    ? never
    : [TokenValue] extends [never]
      ? never
      : [TokenValue] extends [SingleSymbol<TokenValue>]
        ? unknown
        : SelawsTypeError<"Variant.define() requires a single unique symbol token. Use Variant.shared() for string contracts or Variant.structural() for unbranded unions.">;

type SharedVariantContract<Name extends string> =
  IsAny<Name> extends true
    ? never
    : [Name] extends [never]
      ? never
      : [Name] extends [SingleName<Name>]
        ? unknown
        : SelawsTypeError<"Variant.shared() requires a single literal string contract (e.g. 'domain/Event@1'). Use Variant.define() for local symbol tokens.">;

type ClosedCaseEntries<Entries extends readonly CaseEntry[]> =
  IsAny<Entries> extends true
    ? never
    : [Entries] extends [never]
      ? never
      : true extends IsUnion<Entries>
        ? SelawsTypeError<"Variant declarations require a single exact tuple of [name, spec] entries, not a union.">
        : true extends IsMutableArray<Entries>
          ? SelawsTypeError<"Variant declarations require a readonly outer tuple of [name, spec] entries (use 'as const' for prebuilt arrays).">
          : true extends IsMutableArray<Entries[number]>
            ? SelawsTypeError<"Variant declarations require readonly [name, spec] pairs (use 'as const' for prebuilt entries).">
            : number extends [...Entries]["length"]
              ? SelawsTypeError<"Variant declarations require a finite readonly tuple of [name, spec] pairs (not a plain object, open-length array, or an array with extra properties).">
              : [InvalidCaseEntry<Entries>] extends [never]
                ? [DuplicateCaseName<Entries>] extends [never]
                  ? unknown
                  : SelawsTypeError<"Variant case names must be unique.">
                : SelawsTypeError<"Variant case entries must be [literalStringName, Variant.unit | Variant.payload<T>()] pairs (no unions, templates, enums, or mixed unit/payload specs).">;

type CaseSpecsFromEntries<Entries extends readonly CaseEntry[]> = Readonly<{
  [Entry in Entries[number] as EntryName<Entry>]: EntrySpec<Entry>;
}>;

type CaseName<Specs extends CaseSpecs> = Extract<keyof Specs, string>;

type PayloadOf<Spec> = Spec extends Variant.PayloadSpec<infer T> ? T : never;

type CaseSignature<Spec extends CaseSpec> = Spec extends Variant.UnitSpec
  ? Readonly<{ kind: "unit" }>
  : Spec extends Variant.PayloadSpec<infer T>
    ? Readonly<{ kind: "payload"; payload: T }>
    : never;

type CaseKinds<Specs extends CaseSpecs> = {
  readonly [Name in keyof Specs]: Specs[Name]["~selaws.variant.case"];
};

type FamilySignature<Specs extends CaseSpecs> = {
  readonly [K in keyof Specs]: CaseSignature<Specs[K]>;
};

// Invariant, so neither a different case universe nor a different payload substitutes.
type VariantMarker<Specs extends CaseSpecs> = (
  signature: FamilySignature<Specs>,
) => FamilySignature<Specs>;

type FamilyIdentity = Token | null;

// Structural families carry no brand.
type FamilyBrand<
  TokenValue extends FamilyIdentity,
  Specs extends CaseSpecs,
> = TokenValue extends Token
  ? { readonly "~selaws.variant": readonly [TokenValue, VariantMarker<Specs>] }
  : unknown;

type RawVariantValue<
  Specs extends CaseSpecs,
  Name extends CaseName<Specs> = CaseName<Specs>,
> =
  Name extends CaseName<Specs>
    ? Specs[Name] extends Variant.UnitSpec
      ? Readonly<{ tag: Name }>
      : Readonly<{
          tag: Name;
          value: PayloadOf<Specs[Name]>;
        }>
    : never;

type Constructors<
  TokenValue extends FamilyIdentity,
  Specs extends CaseSpecs,
> = Readonly<{
  [Name in CaseName<Specs>]: Specs[Name] extends Variant.UnitSpec
    ? (this: void) => Variant.Tagged<TokenValue, Specs, Name>
    : (
        this: void,
        value: PayloadOf<Specs[Name]>,
      ) => Variant.Tagged<TokenValue, Specs, Name>;
}>;

type UndeclaredHandler<Handler> =
  IsAny<Handler> extends true
    ? never
    : SelawsTypeError<"Variant.match() does not accept a handler for an undeclared case.">;

type CaseHandler<Specs extends CaseSpecs, Name, Out, Handler> =
  Name extends CaseName<Specs>
    ? Specs[Name] extends Variant.UnitSpec
      ? (this: void) => Out
      : (this: void, value: PayloadOf<Specs[Name]>) => Out
    : UndeclaredHandler<Handler>;

// Required properties already report a missing handler, except for names such as
// toString that every object type has.
type ListedHandlers<Names extends PropertyKey, Handlers> = [
  Exclude<Names, keyof Handlers> & keyof typeof Object.prototype,
] extends [never]
  ? unknown
  : SelawsTypeError<"Variant.match() requires an explicit handler for every declared case.">;

// Checking a callback's body reads this type before T is inferred. TypeScript marks such a
// T so that nothing is inferred from it, but a union of marked members alone becomes a plain
// never, which it would infer. A reference to an interface carries the mark. This one has no
// value, and hides Object's members, which would give a returned toString() a context.
interface Unresolved<T> extends Readonly<Record<keyof typeof Object.prototype, never>> {
  readonly "~selaws.unresolved": T;
}

// What a handler may return when its own result is still open: the expected type once that is
// known, read through infer so that no handler decides it.
type OpenResult<Result, Expected> = [Result] extends [never]
  ? [Expected] extends [never]
    ? Unresolved<Expected>
    : [Expected] extends [infer Known]
      ? Known
      : never
  : never;

// A handler's own returns, so that the expected type below never rejects a handler:
// an enclosing call may expect its own unresolved payload.
type HandlerResult<Handler> =
  IsAny<Handler> extends true
    ? never
    : Handler extends (...args: never) => infer R
      ? R | OverloadResult<Handler>
      : never;

// Read case by case: a union of handlers would leave a conditional unresolved in generic code.
type CaseResults<Names extends keyof Out, Out, Handlers, Expected> = {
  [Name in Names]: Name extends keyof Handlers
    ? 0 extends 1 & Handlers[Name]
      ? Expected
      : Out[Name] | OverloadResult<Handlers[Name]>
    : unknown extends Handlers
      ? Expected
      : Out[Name];
}[Names];

// ThisType also contributes Object's members, which would hide handlers named like them.
type NoReceiver<Names extends string> = [
  Names & keyof typeof Object.prototype,
] extends [never]
  ? ThisType<void>
  : unknown;

type VariantFamilyDeclaration<
  TokenValue extends FamilyIdentity,
  Specs extends CaseSpecs,
> = Readonly<{
  token: TokenValue;
  specs: Specs;
}>;

type VariantFamilyDeclarationProperty = "~selaws.variant.family";

type VariantFamilyDeclarationOf<Family> =
  IsAny<Family> extends true
    ? never
    : VariantFamilyDeclarationProperty extends keyof Family
      ? Family extends {
          readonly "~selaws.variant.family"?: infer Declaration;
        }
        ? Exclude<Declaration, undefined>
        : never
      : never;

type ValueOf<Family> =
  VariantFamilyDeclarationOf<Family> extends infer Declaration
    ? Declaration extends VariantFamilyDeclaration<infer TokenValue, infer Specs>
      ? Variant.Tagged<TokenValue, Specs>
      : never
    : never;

// Intersected with the values it came from, it forms a new type, which keeps the user's
// alias: a consumer's declarations and error messages name it instead of the private token.
type BrandOf<Value> = [Value] extends [{ readonly "~selaws.variant": infer Brand }]
  ? { readonly "~selaws.variant": Brand }
  : unknown;

type CaseOf<Value, Name> =
  IsAny<Value> extends true ? never : Extract<Value, Readonly<{ tag: Name }>>;

const unitSpec = Symbol.for("selaws.variant.unit") as Variant.UnitSpec;
const payloadSpec = Symbol.for(
  "selaws.variant.payload",
) as Variant.PayloadSpec<unknown>;

/** Declares one nullary Variant case. */
export const unit: Variant.UnitSpec = unitSpec;

/** Declares one Variant case carrying a payload of T. */
export const payload = <T>(): Variant.PayloadSpec<T> =>
  payloadSpec as Variant.PayloadSpec<T>;

const createFamily = <
  TokenValue extends FamilyIdentity,
  Entries extends readonly CaseEntry[],
>(
  entries: Entries,
): Variant.Family<TokenValue, CaseSpecsFromEntries<Entries>> => {
  if (!Array.isArray(entries)) {
    throw new TypeError("Variant case declarations must be arrays.");
  }

  const specs = new Map<unknown, CaseSpec>();
  const constructors: [name: string, constructor: unknown][] = [];

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index] as unknown;

    if (!Array.isArray(entry) || entry.length !== 2) {
      throw new TypeError("Variant cases must be [name, spec] pairs.");
    }

    const name = entry[0];
    const spec = entry[1];

    if (typeof name !== "string") {
      throw new TypeError("Variant case names must be strings.");
    }

    if (spec !== unitSpec && spec !== payloadSpec) {
      throw new TypeError(
        "Variant cases must be declared with Variant.unit or Variant.payload().",
      );
    }

    specs.set(name, spec);
    constructors.push([
      name,
      spec === unitSpec
        ? () => ({ tag: name })
        : (value: unknown) => ({ tag: name, value }),
    ]);
  }

  const family: Variant.Family<TokenValue, CaseSpecsFromEntries<Entries>> = {
    // Vocabulary owns uniqueness, so it receives every declared name.
    tags: Vocabulary.define(constructors.map(([name]) => name) as never) as never,
    make: Object.freeze(Object.fromEntries(constructors)) as never,
    match: (
      value: Readonly<{ tag: string; value?: unknown }>,
      handlers: Readonly<Record<string, (this: void, value?: unknown) => never>>,
    ): never => {
      const { tag } = value;
      const spec = specs.get(tag);

      if (spec === undefined) {
        throw new TypeError("Variant value has an undeclared case tag.");
      }

      const handler = handlers[tag] as (this: void, value?: unknown) => never;
      return spec === unitSpec ? handler() : handler(value.value);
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
): Variant.Family<TokenValue, CaseSpecsFromEntries<Entries>> => {
  if (typeof token !== "symbol") {
    throw new TypeError("Local Variant declarations require a symbol token.");
  }

  return createFamily<TokenValue, Entries>(entries);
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
): Variant.Family<Name, CaseSpecsFromEntries<Entries>> => {
  if (typeof contract !== "string") {
    throw new TypeError("Shared Variant declarations require a string contract.");
  }

  return createFamily<Name, Entries>(entries);
};

/**
 * Defines a closed case vocabulary with intentional structural value compatibility
 * (no nominal brand). Plain `{ tag }` / `{ tag, value }` literals remain assignable.
 */
export const structural = <const Entries extends readonly CaseEntry[]>(
  entries: Entries & ClosedCaseEntries<Entries>,
): Variant.Family<null, CaseSpecsFromEntries<Entries>> =>
  createFamily<null, Entries>(entries);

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
  /** The spec of a case without a payload. */
  export type UnitSpec = symbol & {
    readonly "~selaws.variant.case": "unit";
  };

  /** The spec of a case that carries a payload of T. */
  export type PayloadSpec<T> = symbol & {
    readonly "~selaws.variant.case": "payload";
    readonly "~selaws.variant.payload": T;
  };

  /** The value union of one declaration, or the selected members of it. */
  export type Tagged<
    TokenValue extends FamilyIdentity,
    Specs extends CaseSpecs,
    Name extends CaseName<Specs> = CaseName<Specs>,
  > = RawVariantValue<Specs, Name> & FamilyBrand<TokenValue, Specs>;

  /** Named public family contract; keeps consumer declaration emit portable. */
  export type Family<TokenValue extends FamilyIdentity, Specs extends CaseSpecs> = {
    readonly "~selaws.variant.family"?: VariantFamilyDeclaration<TokenValue, Specs>;
    /** The case names in declaration order. */
    readonly tags: Vocabulary<
      [CaseName<Specs>] extends [never]
        ? readonly []
        : readonly [CaseName<Specs>, ...CaseName<Specs>[]]
    >;
    readonly make: Constructors<TokenValue, Specs>;
    /**
     * Eliminates this family under the shared Match law.
     * Requires an explicit handler for every declared case
     * and rejects undeclared handler keys (including on prebuilt objects).
     */
    readonly match: {
      // On the function itself: detached, a unit case's match would otherwise pass for a
      // payload case's, whose handler would then run without its payload.
      readonly "~selaws.variant.cases"?: CaseKinds<Specs>;
      <
        Expected,
        Out extends Readonly<Record<CaseName<Specs>, unknown>>,
        Handlers = unknown,
      >(
        this: void,
        value: Tagged<TokenValue, Specs>,
        handlers: { readonly [Name in keyof Handlers]: Handlers[Name] } & {
          readonly [Name in keyof Out]: CaseHandler<
            Specs,
            Name,
            | (Out[Name] & NoInfer<Expected>)
            | HandlerResult<Name extends keyof Handlers ? Handlers[Name] : never>
            | OpenResult<Out[Name] & NoInfer<Expected>, Expected>,
            Name extends keyof Handlers ? Handlers[Name] : never
          >;
        } & ListedHandlers<CaseName<Specs>, Handlers> &
          NoReceiver<CaseName<Specs>>,
      ): [Out] extends [Readonly<Record<CaseName<Specs>, unknown>>]
        ? CaseResults<CaseName<Specs>, Out, Handlers, Expected>
        : Expected;
    };
  };

  /** Extracts the closed value union produced by one Variant family. */
  export type Value<Family> = ValueOf<Family> & BrandOf<ValueOf<Family>>;

  /** Extracts one named case from an exported Variant value union. */
  export type Case<
    Value extends Readonly<{ tag: string }>,
    Name extends Value["tag"],
  > = CaseOf<Value, Name> & BrandOf<Value>;
}
