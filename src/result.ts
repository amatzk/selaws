import type { IsAny, SelawsTypeError } from "./internal/diagnostic.js";
import type { Option } from "./option.js";
import type { Validation } from "./validation.js";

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

/** Recoverable success or error with fail-fast composition. */
export type Result<T, E> = Result.Ok<T> | Result.Err<E>;

// NoInfer<A | B> does not distribute, so neither member matches; read them apart.
type UnblockedValue<R> = [R] extends [infer Member | null]
  ? Member extends Readonly<{ ok: infer Tag; value: infer T }>
    ? true extends Tag
      ? T
      : never
    : never
  : never;

type UnblockedError<R> = [R] extends [infer Member | null]
  ? Member extends Readonly<{ ok: infer Tag; error: infer E }>
    ? false extends Tag
      ? E
      : never
    : never
  : never;

// Position types only: a homomorphic map over an array that carries extra
// properties would otherwise degrade its elements to any. Members is the tuple
// without a NoInfer around it.
type ResultValues<Carriers extends readonly unknown[]> = [Carriers] extends [
  infer Members | null,
]
  ? Members extends readonly unknown[]
    ? readonly [...Members] extends infer Positions extends readonly unknown[]
      ? { readonly [Index in keyof Positions]: Result.Value<Positions[Index]> }
      : never
    : never
  : never;

/**
 * Gives an inline Validation the literal context of the caller's expected type. No
 * value inhabits it, so every argument is checked against, and inferred to, the
 * carrier parameter beside it.
 */
type ValidationContext<T, E> =
  | { readonly valid: true; readonly value: T; readonly "~selaws.context": never }
  | {
      readonly valid: false;
      readonly issues: readonly [E, ...E[]];
      readonly "~selaws.context": never;
    };

/**
 * Gives an inline Result the literal context of the caller's expected type. No value
 * inhabits it, so every argument is checked against, and inferred to, the carrier
 * parameter beside it.
 */
type Context<T, E> =
  | { readonly ok: true; readonly value: T; readonly "~selaws.context": never }
  | { readonly ok: false; readonly error: E; readonly "~selaws.context": never };

type ValidationResultError<E> = [E] extends [never] ? never : readonly [E, ...E[]];

type BroadFunction =
  | FunctionConstructor["prototype"]
  | ((...args: never[]) => unknown)
  | (abstract new (
      ...args: never[]
    ) => unknown);

type HasCallableThen<T> = T extends object
  ? "then" extends keyof T
    ? Extract<T["then"], BroadFunction> extends never
      ? false
      : true
    : false
  : false;

type AsynchronousRead =
  "Result.attempt() expects a synchronous thunk; use attemptAsync() for Promise-like returns.";

type SynchronousRead<T> =
  IsAny<T> extends true
    ? unknown
    : true extends (T extends unknown ? HasCallableThen<T> : never)
      ? SelawsTypeError<AsynchronousRead>
      : unknown;

type SynchronousValue =
  | string
  | number
  | bigint
  | boolean
  | symbol
  | null
  | undefined
  | (object & { readonly then?: SelawsTypeError<AsynchronousRead> });

/** Constructs a successful Result and preserves the error axis as never. */
export const ok = <T>(value: T): Result<T, never> => ({
  ok: true,
  value,
});

/** Constructs an error Result and preserves the value axis as never. */
export const err = <E>(error: E): Result<never, E> => ({
  error,
  ok: false,
});

/** Eliminates a Result under the shared Match law. */
export const match = <
  T,
  E,
  A,
  B,
  OkHandler = unknown,
  ErrHandler = unknown,
  C extends Result<unknown, unknown> = Result<T, E>,
>(
  result: C | Context<NoInfer<T>, NoInfer<E>>,
  arms: Readonly<{
    ok: OkHandler &
      ((this: void, value: Result.Value<C>) => CallbackReturn<A, OkHandler>);
    err: ErrHandler &
      ((this: void, error: Result.Error<C>) => CallbackReturn<B, ErrHandler>);
  }> &
    ThisType<void>,
): A | B | OverloadResult<OkHandler> | OverloadResult<ErrHandler> => {
  // A handler is read before the call, because arms.ok(…) would make arms its receiver.
  if (result.ok) {
    const handler = arms.ok;
    return handler(result.value as never) as never;
  }

  const handler = arms.err;
  return handler(result.error as never) as never;
};

/** Transforms Ok and preserves Err. */
export const map = <
  T,
  E,
  U,
  Transform = unknown,
  C extends Result<unknown, unknown> = Result<T, E>,
>(
  result: C | Context<NoInfer<T>, NoInfer<E>>,
  transform: Transform &
    ((this: void, value: Result.Value<C>) => CallbackReturn<U, Transform>),
): Result<U | OverloadResult<Transform>, Result.Error<C> | ExpectedPath<E>> =>
  (result.ok ? ok(transform(result.value as never)) : result) as never;

/** Transforms Err and preserves Ok. */
export const mapError = <
  T,
  E,
  F,
  Transform = unknown,
  C extends Result<unknown, unknown> = Result<T, E>,
>(
  result: C | Context<NoInfer<T>, NoInfer<E>>,
  transform: Transform &
    ((this: void, error: Result.Error<C>) => CallbackReturn<F, Transform>),
): Result<Result.Value<C> | ExpectedPath<T>, F | OverloadResult<Transform>> =>
  (result.ok ? result : err(transform(result.error as never))) as never;

// Sequencing infers R from the returned Result alone and U, F from the caller's
// expected type alone. The false branch is unreachable: it only gives the
// expected type a path to U and F, so literals in callbacks keep their context.

/** Sequences a Result-producing computation and short-circuits on Err. */
export const andThen = <
  T,
  E,
  U,
  F,
  R extends Result<unknown, unknown>,
  Next = unknown,
  C extends Result<unknown, unknown> = Result<T, E>,
>(
  result: C | Context<NoInfer<T>, NoInfer<E>>,
  next: Next & ((this: void, value: Result.Value<C>) => R & NoInfer<Result<U, F>>),
): [R] extends [Result<unknown, unknown>]
  ?
      | Result<
          Result.Value<R | OverloadResult<Next>>,
          Result.Error<C> | ExpectedPath<E> | Result.Error<R | OverloadResult<Next>>
        >
      | NonCarrier<OverloadResult<Next>, Result<unknown, unknown>>
  : Result<U & Result.Value<R>, F & Result.Error<R>> =>
  (result.ok ? next(result.value as never) : result) as never;

/** Recovers from Err with another Result-producing computation. */
export const orElse = <
  T,
  E,
  U,
  F,
  R extends Result<unknown, unknown>,
  Recover = unknown,
  C extends Result<unknown, unknown> = Result<T, E>,
>(
  result: C | Context<NoInfer<T>, NoInfer<E>>,
  recover: Recover &
    ((this: void, error: Result.Error<C>) => R & NoInfer<Result<U, F>>),
): [R] extends [Result<unknown, unknown>]
  ?
      | Result<
          Result.Value<C> | ExpectedPath<T> | Result.Value<R | OverloadResult<Recover>>,
          Result.Error<R | OverloadResult<Recover>>
        >
      | NonCarrier<OverloadResult<Recover>, Result<unknown, unknown>>
  : Result<U & Result.Value<R>, F & Result.Error<R>> =>
  (result.ok ? result : recover(result.error as never)) as never;

// An any carrier holds unknown payloads at every depth.
type FlatValue<C> = 0 extends 1 & C ? unknown : Result.Value<Result.Value<C>>;
type FlatError<C> = 0 extends 1 & C ? unknown : Result.Error<Result.Value<C>>;

/** Removes one explicit nested Result layer. */
export const flatten = <
  U,
  F,
  E,
  C extends Result<Result<unknown, unknown>, unknown> = Result<Result<U, F>, E>,
>(
  result: C,
): Result<
  FlatValue<C> | ExpectedPath<U>,
  Result.Error<C> | ExpectedPath<E> | FlatError<C> | ExpectedPath<F>
> => {
  const outer = result as Result<unknown, unknown>;
  return (outer.ok ? outer.value : outer) as never;
};

/** Returns the Ok value or an eager fallback. */
export const unwrapOr = <T, E, U, C extends Result<unknown, unknown> = Result<T, E>>(
  result: C | Context<NoInfer<T>, NoInfer<E>>,
  fallback: U,
): Result.Value<C> | ExpectedPath<T> | U =>
  (result.ok ? result.value : fallback) as never;

/** Returns the Ok value or evaluates a lazy fallback from Err. */
export const unwrapOrElse = <
  T,
  E,
  U,
  Fallback = unknown,
  C extends Result<unknown, unknown> = Result<T, E>,
>(
  result: C | Context<NoInfer<T>, NoInfer<E>>,
  fallback: Fallback &
    ((this: void, error: Result.Error<C>) => CallbackReturn<U, Fallback>),
): Result.Value<C> | ExpectedPath<T> | U | OverloadResult<Fallback> =>
  (result.ok ? result.value : fallback(result.error as never)) as never;

/**
 * Combines a tuple or array of already-materialized Results in input order.
 *
 * The first Err is returned; complete success produces a new position-preserving
 * tuple.
 */
export const all = <const R extends readonly Result<unknown, unknown>[]>(
  results: R,
): Result<ResultValues<R>, Result.Error<R[number]>> => {
  const values: unknown[] = [];
  const length = results.length;

  for (let index = 0; index < length; index += 1) {
    const result = results[index] as Result<unknown, unknown>;
    if (!result.ok) {
      return result as Result.Err<Result.Error<R[number]>>;
    }
    values.push(result.value);
  }

  return ok(values as never);
};

/** Converts presence into Result, lazily creating an error for None. */
export const fromOption = <
  T,
  E,
  OnNone = unknown,
  C extends Option<unknown> = Option<T>,
>(
  option: C,
  onNone: OnNone & ((this: void) => CallbackReturn<E, OnNone>),
): Result<Option.Value<C> | ExpectedPath<T>, E | OverloadResult<OnNone>> =>
  (option.some ? ok(option.value) : err(onNone())) as never;

/**
 * Converts Validation into Result.
 *
 * Invalid contributes its complete non-empty issue collection as one Result
 * error value.
 */
export const fromValidation = <
  T = never,
  E = never,
  C extends Validation<unknown, unknown> = Validation<T, E>,
>(
  validation: C | ValidationContext<NoInfer<T>, NoInfer<E>>,
): Result<
  Validation.Value<C> | ExpectedPath<T>,
  ValidationResultError<Validation.Issue<C> | ExpectedPath<E>>
> => (validation.valid ? ok(validation.value) : err(validation.issues)) as never;

type Attempt = {
  <T, E, Read = unknown, MapThrown = unknown>(
    read: Read &
      ((this: void) => CallbackReturn<T, Read>) &
      SynchronousRead<T | OverloadResult<Read>>,
    mapThrown: MapThrown &
      ((this: void, caught: unknown) => CallbackReturn<E, MapThrown>),
  ): Result<T | OverloadResult<Read>, E | OverloadResult<MapThrown>>;

  // Accepts a type parameter that extends plain data. An object constraint cannot
  // exclude a subtype with a then method, so the runtime check covers that case.
  <T extends SynchronousValue, E, Read = unknown, MapThrown = unknown>(
    read: Read &
      ((this: void) => T) &
      ([Returns<Read, never>] extends [SynchronousValue] ? unknown : never),
    mapThrown: MapThrown &
      ((this: void, caught: unknown) => CallbackReturn<E, MapThrown>),
  ): Result<T | OverloadResult<Read>, E | OverloadResult<MapThrown>>;
};

/**
 * Captures one synchronous invocation boundary as Result.
 *
 * Thrown values are mapped from `unknown` into the caller's recoverable error
 * type. Synchronous only: a visibly Promise-like return type is rejected
 * statically, and a returned thenable raises a contract `TypeError` outside
 * `mapThrown` (use `attemptAsync()` for Promises). A thrown mapper remains an abrupt JavaScript completion.
 *
 * @example
 * ```ts
 * const parsed = Result.attempt(
 *   () => JSON.parse(text) as unknown,
 *   (cause) => ({ kind: "invalid-json" as const, cause }),
 * );
 * ```
 */
export const attempt: Attempt = <T, E>(
  read: (this: void) => T,
  mapThrown: (this: void, caught: unknown) => E,
): Result<never, never> => {
  let value: T;

  try {
    value = read();
  } catch (caught) {
    return err(mapThrown(caught)) as never;
  }

  if (typeof (value as { then?: unknown } | null | undefined)?.then === "function") {
    throw new TypeError("attempt() expects a synchronous thunk.");
  }

  return ok(value) as never;
};

// Every Promise-like member of a union return counts, not only the first one inferred.
type AsyncResult<Read> =
  | OverloadResult<Read>
  | (Held<Read> extends (...args: never) => infer R
      ? R extends PromiseLike<unknown>
        ? R
        : never
      : never);

/**
 * Captures one asynchronous invocation boundary as Result.
 *
 * Invocation throws and returned Promise-like rejection are mapped through the
 * same caller-owned recoverable error vocabulary. A thrown mapper remains an
 * abrupt JavaScript completion.
 */
export const attemptAsync = async <T, E, Read = unknown, MapThrown = unknown>(
  read: Read & ((this: void) => PromiseLike<T> | AsyncResult<Read> | Pending<T>),
  mapThrown: MapThrown &
    ((this: void, caught: unknown) => CallbackReturn<E, MapThrown>),
): Promise<Result<Awaited<T | AsyncResult<Read>>, E | OverloadResult<MapThrown>>> => {
  try {
    return ok(await read()) as never;
  } catch (caught) {
    return err(mapThrown(caught)) as never;
  }
};

type ResultFacade = Readonly<{
  all: typeof all;
  andThen: typeof andThen;
  attempt: typeof attempt;
  attemptAsync: typeof attemptAsync;
  err: typeof err;
  flatten: typeof flatten;
  fromOption: typeof fromOption;
  fromValidation: typeof fromValidation;
  map: typeof map;
  mapError: typeof mapError;
  match: typeof match;
  ok: typeof ok;
  orElse: typeof orElse;
  unwrapOr: typeof unwrapOr;
  unwrapOrElse: typeof unwrapOrElse;
}>;

/** Complete owner-qualified Result facade, including explicit control boundaries. */
export const Result: ResultFacade = Object.freeze({
  all,
  andThen,
  attempt,
  attemptAsync,
  err,
  flatten,
  fromOption,
  fromValidation,
  map,
  mapError,
  match,
  ok,
  orElse,
  unwrapOr,
  unwrapOrElse,
});

export namespace Result {
  /** A successful Result value. */
  export type Ok<T> = Readonly<{
    ok: true;
    value: T;
  }>;

  /** A recoverable Result error value. */
  export type Err<E> = Readonly<{
    ok: false;
    error: E;
  }>;

  /** Extracts the success value type from a Result union. */
  export type Value<R> =
    R extends Readonly<{ ok: infer Tag; value: infer T }>
      ? true extends Tag
        ? T
        : never
      : UnblockedValue<R>;

  /** Extracts the error value type from a Result union. */
  export type Error<R> =
    R extends Readonly<{ ok: infer Tag; error: infer E }>
      ? false extends Tag
        ? E
        : never
      : UnblockedError<R>;
}
