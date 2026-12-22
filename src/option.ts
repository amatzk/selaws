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

// Unlike Exclude, any leaves nothing behind.
type NonCarrier<R, Carrier> = 0 extends 1 & R ? never : Exclude<R, Carrier>;

/**
 * Explicit presence or reasonless absence.
 *
 * Use `Result` or a domain `Variant` when absence needs a reason.
 * `some(undefined)` is still `Some`; use `fromUndefined`/`fromNullable` to map
 * JS sentinels to `None`.
 */
export type Option<T> = Option.Some<T> | Option.None;

// NoInfer<A | B> does not distribute, so neither member matches; read them apart.
type UnblockedValue<O> = [O] extends [infer Member | null]
  ? Member extends Readonly<{ some: infer Tag; value: infer T }>
    ? true extends Tag
      ? T
      : never
    : never
  : never;

// Position types only: a homomorphic map over an array that carries extra
// properties would otherwise degrade its elements to any. Members is the tuple
// without a NoInfer around it.
type OptionValues<Carriers extends readonly unknown[]> = [Carriers] extends [
  infer Members | null,
]
  ? Members extends readonly unknown[]
    ? readonly [...Members] extends infer Positions extends readonly unknown[]
      ? { readonly [Index in keyof Positions]: Option.Value<Positions[Index]> }
      : never
    : never
  : never;

/**
 * Gives an inline Option the literal context of the caller's expected type. No value
 * inhabits it, so every argument is checked against, and inferred to, the carrier
 * parameter beside it.
 */
type Context<T> =
  | { readonly some: true; readonly value: T; readonly "~selaws.context": never }
  | { readonly some: false; readonly "~selaws.context": never };

/** Constructs a present Option value. */
export const some = <T>(value: T): Option<T> => ({
  some: true,
  value,
});

/** Constructs reasonless absence. */
export const none = (): Option<never> => ({
  some: false,
});

// Shared callback typing: the result is what callbacks return, and an expected
// type only gives their literals context. OverloadResult adds the returns that
// inference drops from an overloaded callback. A kept payload X is written as
// X | ExpectedPath<T>, which equals X and leads the expected type to T.

/** Eliminates an Option under the shared Match law. */
export const match = <
  T,
  A,
  B,
  SomeHandler = unknown,
  NoneHandler = unknown,
  C extends Option<unknown> = Option<T>,
>(
  option: C | Context<NoInfer<T>>,
  arms: Readonly<{
    some: SomeHandler &
      ((this: void, value: Option.Value<C>) => CallbackReturn<A, SomeHandler>);
    none: NoneHandler & ((this: void) => CallbackReturn<B, NoneHandler>);
  }> &
    ThisType<void>,
): A | B | OverloadResult<SomeHandler> | OverloadResult<NoneHandler> => {
  // A handler is read before the call, because arms.some(…) would make arms its receiver.
  if (option.some) {
    const handler = arms.some;
    return handler(option.value as never) as never;
  }

  const handler = arms.none;
  return handler() as never;
};

/** Transforms the Some value and preserves None. */
export const map = <T, U, Transform = unknown, C extends Option<unknown> = Option<T>>(
  option: C | Context<NoInfer<T>>,
  transform: Transform &
    ((this: void, value: Option.Value<C>) => CallbackReturn<U, Transform>),
): Option<U | OverloadResult<Transform>> =>
  (option.some ? some(transform(option.value as never)) : option) as never;

// Sequencing infers R from the returned Option alone and U from the caller's
// expected type alone. The false branch is unreachable: it only gives the
// expected type a path to U, so literals in callbacks keep their context.

/** Sequences an Option-producing computation when a value is present. */
export const andThen = <
  T,
  U,
  R extends Option<unknown>,
  Next = unknown,
  C extends Option<unknown> = Option<T>,
>(
  option: C | Context<NoInfer<T>>,
  next: Next & ((this: void, value: Option.Value<C>) => R & NoInfer<Option<U>>),
): [R] extends [Option<unknown>]
  ?
      | Option<Option.Value<R | OverloadResult<Next>>>
      | NonCarrier<OverloadResult<Next>, Option<unknown>>
  : Option<U & Option.Value<R>> =>
  (option.some ? next(option.value as never) : option) as never;

/** Lazily provides another Option when the input is None. */
export const orElse = <
  T,
  U,
  R extends Option<unknown>,
  Fallback = unknown,
  C extends Option<unknown> = Option<T>,
>(
  option: C | Context<NoInfer<T>>,
  fallback: Fallback & ((this: void) => R & NoInfer<Option<U>>),
): [R] extends [Option<unknown>]
  ?
      | Option<
          Option.Value<C> | ExpectedPath<T> | Option.Value<R | OverloadResult<Fallback>>
        >
      | NonCarrier<OverloadResult<Fallback>, Option<unknown>>
  : Option<U & Option.Value<R>> => (option.some ? option : fallback()) as never;

// An any carrier holds an unknown payload at every depth.
type Flat<C> = 0 extends 1 & C ? unknown : Option.Value<Option.Value<C>>;

/** Removes one explicit nested Option layer. */
export const flatten = <U, C extends Option<Option<unknown>> = Option<Option<U>>>(
  option: C,
): Option<Flat<C> | ExpectedPath<U>> => {
  const outer = option as Option<unknown>;
  return (outer.some ? outer.value : outer) as never;
};

type Filter = {
  /** Retains Some when a type-guard predicate accepts its value. */
  <
    T,
    U extends Option.Value<C>,
    Predicate = unknown,
    C extends Option<unknown> = Option<T>,
  >(
    option: C | Context<NoInfer<T>>,
    predicate: Predicate & ((this: void, value: Option.Value<C>) => value is U),
  ): [C] extends [Option<unknown>]
    ? Option<[OverloadResult<Predicate>] extends [never] ? U : Option.Value<C>>
    : Option<T>;

  /** Retains Some when the predicate accepts its value. */
  <T, C extends Option<unknown> = Option<T>>(
    option: C | Context<NoInfer<T>>,
    predicate: (this: void, value: Option.Value<C>) => boolean,
  ): Option<Option.Value<C> | ExpectedPath<T>>;
};

/** Retains Some when the predicate accepts its value. */
export const filter: Filter = <T>(
  option: Option<T>,
  predicate: (this: void, value: T) => boolean,
) => (option.some && !predicate(option.value) ? none() : option) as never;

/** Returns the Some value or an eager fallback. */
export const unwrapOr = <T, U, C extends Option<unknown> = Option<T>>(
  option: C | Context<NoInfer<T>>,
  fallback: U,
): Option.Value<C> | ExpectedPath<T> | U =>
  (option.some ? option.value : fallback) as never;

/** Returns the Some value or evaluates a lazy fallback. */
export const unwrapOrElse = <
  T,
  U,
  Fallback = unknown,
  C extends Option<unknown> = Option<T>,
>(
  option: C | Context<NoInfer<T>>,
  fallback: Fallback & ((this: void) => CallbackReturn<U, Fallback>),
): Option.Value<C> | ExpectedPath<T> | U | OverloadResult<Fallback> =>
  (option.some ? option.value : fallback()) as never;

/**
 * Combines a tuple or array of already-materialized Options.
 *
 * All Some values produce a new position-preserving tuple; any None produces None.
 */
export const all = <const O extends readonly Option<unknown>[]>(
  options: O,
): Option<OptionValues<O>> => {
  const values: unknown[] = [];
  const length = options.length;

  for (let index = 0; index < length; index += 1) {
    const option = options[index] as Option<unknown>;
    if (!option.some) {
      return none();
    }
    values.push(option.value);
  }

  return some(values as never);
};

/** Maps exactly undefined to None and every other value to Some. */
export const fromUndefined = <T>(
  value: T,
): Option<T & (NonNullable<unknown> | null)> =>
  value === undefined ? none() : some(value as T & (NonNullable<unknown> | null));

/** Maps null or undefined to None and every other value to Some. */
export const fromNullable = <T>(value: T): Option<NonNullable<T>> =>
  value === undefined || value === null ? none() : some(value as NonNullable<T>);

type OptionFacade = Readonly<{
  all: typeof all;
  andThen: typeof andThen;
  filter: typeof filter;
  flatten: typeof flatten;
  fromNullable: typeof fromNullable;
  fromUndefined: typeof fromUndefined;
  map: typeof map;
  match: typeof match;
  none: typeof none;
  orElse: typeof orElse;
  some: typeof some;
  unwrapOr: typeof unwrapOr;
  unwrapOrElse: typeof unwrapOrElse;
}>;

/** Facade for Option construction, transformation, elimination, and collection. */
export const Option: OptionFacade = Object.freeze({
  all,
  andThen,
  filter,
  flatten,
  fromNullable,
  fromUndefined,
  map,
  match,
  none,
  orElse,
  some,
  unwrapOr,
  unwrapOrElse,
});

export namespace Option {
  /** A present Option value. */
  export type Some<T> = Readonly<{
    some: true;
    value: T;
  }>;

  /** Reasonless absence. */
  export type None = Readonly<{
    some: false;
  }>;

  /** Extracts the present value type from an Option union. */
  export type Value<O> =
    O extends Readonly<{ some: infer Tag; value: infer T }>
      ? true extends Tag
        ? T
        : never
      : UnblockedValue<O>;
}
