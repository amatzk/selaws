import type { IsAny, SelawsTypeError } from "./internal/diagnostic.js";
import type { IsMutableArray, IsUnion, SingleName } from "./internal/scalar.js";
import type { Option } from "./option.js";
import type { Result } from "./result.js";

// Unexported here so that consumer declarations inline it instead of naming a private module.
type Same<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

// Names a type without inferring to it, yet still distributes once it is known, which NoInfer does not.
type Held<T> = [T][T extends unknown ? 0 : never];

// Never. It only gives the caller's expected type a path to T, so literals keep their
// context. X | ExpectedPath<T> is X itself, which keeps the user's alias.
type ExpectedPath<T> = [T] extends [never] ? T : never;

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
type Returns<Callback, Sole = UnionResult<Callback>> = Callback extends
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

// Held, so that an expected type never becomes a candidate for the callback itself.
type OverloadResult<Callback> = Returns<Held<Callback>>;

// Checking a callback's body reads this type before T is inferred. TypeScript marks such a
// T so that nothing is inferred from it, but a union of marked members alone becomes a plain
// never, which it would infer. A reference to an interface carries the mark. This one has no
// value, and hides Object's members, which would give a returned toString() a context.
interface Unresolved<T> extends Readonly<Record<keyof typeof Object.prototype, never>> {
  readonly "~selaws.unresolved": T;
}

type Pending<T> = [T] extends [never] ? Unresolved<T> : never;

// What a callback may return: U, and the returns that inference drops from it.
type CallbackReturn<U, Callback> = U | OverloadResult<Callback> | Pending<U>;

/** Valid data or a non-empty ordered issue collection. */
export type Validation<T, E> = Validation.Valid<T> | Validation.Invalid<E>;

/**
 * Gives an inline carrier the literal context of the caller's expected type. No
 * value inhabits it, so every argument is checked against, and inferred to, the
 * carrier parameter beside it.
 */
type Context<T, E> =
  | { readonly valid: true; readonly value: T; readonly "~selaws.context": never }
  | {
      readonly valid: false;
      readonly issues: readonly [E, ...E[]];
      readonly "~selaws.context": never;
    };

// NoInfer<A | B> does not distribute, so neither member matches; read them apart.
type UnblockedValue<V> = [V] extends [infer Member | null]
  ? Member extends Readonly<{ valid: infer Tag; value: infer T }>
    ? true extends Tag
      ? T
      : never
    : never
  : never;

type UnblockedIssue<V> = [V] extends [infer Member | null]
  ? Member extends Readonly<{
      valid: infer Tag;
      issues: readonly [infer E, ...(infer E)[]];
    }>
    ? false extends Tag
      ? E
      : never
    : never
  : never;

// Position types only: a homomorphic map over an array that carries extra
// properties would otherwise degrade its elements to any. Members is the tuple
// without a NoInfer around it.
type ValidationValues<Carriers extends readonly unknown[]> = [Carriers] extends [
  infer Members | null,
]
  ? Members extends readonly unknown[]
    ? readonly [...Members] extends infer Positions extends readonly unknown[]
      ? { readonly [Index in keyof Positions]: Validation.Value<Positions[Index]> }
      : never
    : never
  : never;

type ValidationStructEntry = readonly [
  key: string,
  validation: Validation<unknown, unknown>,
];

type StructKey<Entry> = Entry extends readonly [infer Key extends string, unknown]
  ? Key
  : never;

type StructValidation<Entry> = Entry extends readonly [string, infer V] ? V : never;

type InvalidStructEntry<Entries extends readonly ValidationStructEntry[]> = {
  [Index in keyof Entries]: Entries[Index] extends readonly [
    infer Key extends string,
    unknown,
  ]
    ? IsAny<Key> extends true
      ? Index
      : [Key] extends [never]
        ? Index
        : [Key] extends [SingleName<Key>]
          ? never
          : Index
    : Index;
}[number];

type StructKeyPositions<Entries extends readonly ValidationStructEntry[]> = {
  [Index in keyof Entries as Index extends `${number}`
    ? StructKey<Entries[Index]>
    : never]: Index;
};

// Each position must be the only position recorded for its key.
type DuplicateStructKey<
  Entries extends readonly ValidationStructEntry[],
  Positions extends Readonly<Record<string, unknown>> = StructKeyPositions<Entries>,
> = {
  [Index in keyof Entries]: Index extends `${number}`
    ? [Positions[StructKey<Entries[Index]>]] extends [Index]
      ? never
      : Index
    : never;
}[number];

type ClosedStructEntries<Entries extends readonly ValidationStructEntry[]> =
  IsAny<Entries> extends true
    ? never
    : [Entries] extends [never]
      ? never
      : true extends IsUnion<Entries>
        ? SelawsTypeError<"Validation.struct() requires a single exact tuple of [key, Validation] pairs, not a union.">
        : true extends IsMutableArray<Entries>
          ? SelawsTypeError<"Validation.struct() requires a readonly outer tuple of [key, Validation] pairs (use 'as const' for prebuilt arrays).">
          : true extends IsMutableArray<Entries[number]>
            ? SelawsTypeError<"Validation.struct() requires readonly [key, Validation] pairs (use 'as const' for prebuilt entries).">
            : number extends [...Entries]["length"]
              ? SelawsTypeError<"Validation.struct() expects a finite readonly tuple of [key, Validation] pairs (not a plain object, open-length array, or an array with extra properties).">
              : [InvalidStructEntry<Entries>] extends [never]
                ? [DuplicateStructKey<Entries>] extends [never]
                  ? unknown
                  : SelawsTypeError<"Validation.struct() keys must be unique.">
                : SelawsTypeError<"Validation.struct() keys must be single raw literal strings (no unions, broad strings, enums, or branded keys).">;

type ValidationStructValues<Entries extends readonly ValidationStructEntry[]> =
  Readonly<{
    [Entry in Entries[number] as StructKey<Entry>]: Validation.Value<
      StructValidation<Entry>
    >;
  }>;

type ValidationStructIssue<Entries extends readonly ValidationStructEntry[]> =
  Validation.Issue<StructValidation<Entries[number]>>;

/** Constructs a successful Validation and preserves the issue axis as never. */
export const valid = <T>(value: T): Validation<T, never> => ({
  valid: true,
  value,
});

/** Constructs an Invalid with at least one issue and preserves issue order. */
export const invalid = <C, I extends readonly [C, ...C[]] = readonly [C, ...C[]]>(
  ...issues: I
): Validation<never, I[number] | ExpectedPath<C>> => {
  if (issues.length === 0) {
    throw new TypeError("Validation.invalid() expects at least one issue.");
  }

  return { issues, valid: false };
};

/** Eliminates a Validation under the shared Match law. */
export const match = <
  T,
  E,
  A,
  B,
  ValidHandler = unknown,
  InvalidHandler = unknown,
  C extends Validation<unknown, unknown> = Validation<T, E>,
>(
  validation: C | Context<NoInfer<T>, NoInfer<E>>,
  arms: Readonly<{
    valid: ValidHandler &
      ((this: void, value: Validation.Value<C>) => CallbackReturn<A, ValidHandler>);
    invalid: InvalidHandler &
      ((
        this: void,
        issues: readonly [Validation.Issue<C>, ...Validation.Issue<C>[]],
      ) => CallbackReturn<B, InvalidHandler>);
  }> &
    ThisType<void>,
): A | B | OverloadResult<ValidHandler> | OverloadResult<InvalidHandler> => {
  // A handler is read before the call, because arms.valid(…) would make arms its receiver.
  if (validation.valid) {
    const handler = arms.valid;
    return handler(validation.value as never) as never;
  }

  const handler = arms.invalid;
  return handler(validation.issues as never) as never;
};

/** Transforms Valid and preserves Invalid. */
export const map = <
  T,
  E,
  U,
  Transform = unknown,
  C extends Validation<unknown, unknown> = Validation<T, E>,
>(
  validation: C | Context<NoInfer<T>, NoInfer<E>>,
  transform: Transform &
    ((this: void, value: Validation.Value<C>) => CallbackReturn<U, Transform>),
): Validation<U | OverloadResult<Transform>, Validation.Issue<C> | ExpectedPath<E>> =>
  (validation.valid
    ? valid(transform(validation.value as never))
    : validation) as never;

/** Transforms every issue one-for-one while preserving issue order. */
export const mapIssue = <
  T,
  E,
  F,
  Transform = unknown,
  C extends Validation<unknown, unknown> = Validation<T, E>,
>(
  validation: C | Context<NoInfer<T>, NoInfer<E>>,
  transform: Transform &
    ((this: void, issue: Validation.Issue<C>) => CallbackReturn<F, Transform>),
): Validation<Validation.Value<C> | ExpectedPath<T>, F | OverloadResult<Transform>> => {
  if (validation.valid) {
    return validation as never;
  }

  const issues: unknown[] = [];

  for (let index = 0; index < validation.issues.length; index += 1) {
    issues.push(transform(validation.issues[index] as Validation.Issue<C>));
  }

  return { issues: issues as never, valid: false };
};

/** Returns the Valid value or an eager fallback. */
export const unwrapOr = <
  T,
  E,
  U,
  C extends Validation<unknown, unknown> = Validation<T, E>,
>(
  validation: C | Context<NoInfer<T>, NoInfer<E>>,
  fallback: U,
): Validation.Value<C> | ExpectedPath<T> | U =>
  (validation.valid ? validation.value : fallback) as never;

/** Returns the Valid value or evaluates a lazy fallback from all issues. */
export const unwrapOrElse = <
  T,
  E,
  U,
  Fallback = unknown,
  C extends Validation<unknown, unknown> = Validation<T, E>,
>(
  validation: C | Context<NoInfer<T>, NoInfer<E>>,
  fallback: Fallback &
    ((
      this: void,
      issues: readonly [Validation.Issue<C>, ...Validation.Issue<C>[]],
    ) => CallbackReturn<U, Fallback>),
): Validation.Value<C> | ExpectedPath<T> | U | OverloadResult<Fallback> =>
  (validation.valid ? validation.value : fallback(validation.issues as never)) as never;

/**
 * Accumulates a tuple or array of already-materialized Validations.
 *
 * Complete success preserves value positions; failure concatenates all issues in
 * input order.
 */
export const all = <const V extends readonly Validation<unknown, unknown>[]>(
  validations: V,
): Validation<ValidationValues<V>, Validation.Issue<V[number]>> => {
  const values: unknown[] = [];
  const issues: unknown[] = [];

  for (let index = 0; index < validations.length; index += 1) {
    const validation = validations[index] as Validation<unknown, unknown>;
    if (validation.valid) {
      values.push(validation.value);
    } else {
      for (let at = 0; at < validation.issues.length; at += 1) {
        issues.push(validation.issues[at]);
      }
    }
  }

  // A value for every position means that none was Invalid.
  return values.length === validations.length
    ? valid(values as never)
    : { issues: issues as never, valid: false };
};

/**
 * Accumulates a finite readonly tuple of `[key, Validation]` pairs (not a plain
 * object) with unique raw string literal keys.
 *
 * Complete success builds a readonly object with the declared keys; failure
 * concatenates every issue collection in entry order.
 *
 * @example
 * ```ts
 * const form = Validation.struct([
 *   ["name", validateName(raw.name)],
 *   ["email", validateEmail(raw.email)],
 * ]);
 * ```
 */
export const struct = <const Entries extends readonly ValidationStructEntry[]>(
  entries: Entries & ClosedStructEntries<Entries>,
): Validation<ValidationStructValues<Entries>, ValidationStructIssue<Entries>> => {
  if (!Array.isArray(entries)) {
    throw new TypeError("Validation.struct() expects an array of entries.");
  }

  const fields = new Map<string, Validation<unknown, unknown>>();

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index] as unknown;

    if (!Array.isArray(entry) || entry.length !== 2) {
      throw new TypeError("Validation.struct() expects [key, Validation] pairs.");
    }

    const key = entry[0];

    if (typeof key !== "string") {
      throw new TypeError("Validation.struct() keys must be strings.");
    }

    if (fields.has(key)) {
      throw new TypeError("Validation.struct() keys must be unique.");
    }

    fields.set(key, entry[1]);
  }

  return map(all([...fields.values()]), (values) =>
    Object.fromEntries([...fields.keys()].map((key, index) => [key, values[index]])),
  ) as never;
};

/**
 * Converts Ok to Valid and Err to one Invalid issue without flattening array errors.
 */
export const fromResult = <T, E, C extends Result<unknown, unknown> = Result<T, E>>(
  result: C,
): Validation<Result.Value<C> | ExpectedPath<T>, Result.Error<C> | ExpectedPath<E>> =>
  (result.ok ? valid(result.value) : invalid(result.error)) as never;

/** Converts presence into Validation, lazily creating one issue for None. */
export const fromOption = <
  T,
  E,
  OnNone = unknown,
  C extends Option<unknown> = Option<T>,
>(
  option: C,
  onNone: OnNone & ((this: void) => CallbackReturn<E, OnNone>),
): Validation<Option.Value<C> | ExpectedPath<T>, E | OverloadResult<OnNone>> =>
  (option.some ? valid(option.value) : invalid(onNone())) as never;

type ValidationFacade = Readonly<{
  all: typeof all;
  fromOption: typeof fromOption;
  fromResult: typeof fromResult;
  invalid: typeof invalid;
  map: typeof map;
  mapIssue: typeof mapIssue;
  match: typeof match;
  struct: typeof struct;
  unwrapOr: typeof unwrapOr;
  unwrapOrElse: typeof unwrapOrElse;
  valid: typeof valid;
}>;

/** Facade for Validation construction, transformation, and accumulation. */
export const Validation: ValidationFacade = Object.freeze({
  all,
  fromOption,
  fromResult,
  invalid,
  map,
  mapIssue,
  match,
  struct,
  unwrapOr,
  unwrapOrElse,
  valid,
});

export namespace Validation {
  /** A successful Validation value. */
  export type Valid<T> = Readonly<{
    valid: true;
    value: T;
  }>;

  /** One-or-more accumulated Validation issues. */
  export type Invalid<E> = Readonly<{
    valid: false;
    issues: readonly [E, ...E[]];
  }>;

  /** Extracts the successful value type from a Validation union. */
  export type Value<V> =
    V extends Readonly<{ valid: infer Tag; value: infer T }>
      ? true extends Tag
        ? T
        : never
      : UnblockedValue<V>;

  /** Extracts one issue type from a Validation union. */
  export type Issue<V> =
    V extends Readonly<{ valid: infer Tag; issues: readonly [infer E, ...(infer E)[]] }>
      ? false extends Tag
        ? E
        : never
      : UnblockedIssue<V>;
}
