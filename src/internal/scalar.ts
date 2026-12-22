/** Immutable scalar carriers that can hold Selaws phantom meaning. */
export type Scalar = string | number | bigint | boolean | symbol;

/**
 * Scalars whose literal types can denote exactly one runtime value. Symbol types
 * cannot: one type may name many symbols and one symbol may have many types.
 */
export type RawScalar = string | number | bigint | boolean;

export type Token = string | symbol;

export type IsUnion<T, Whole = T> = T extends Whole
  ? [Whole] extends [T]
    ? false
    : true
  : never;

export type IsMutableArray<Value> = Value extends unknown[] ? true : false;

// A raw literal must not carry a distinct nominal enum type. In particular,
// separate enum members with equal runtime values can be disjoint in TypeScript.
type Same<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? (<T>() => T extends B ? 1 : 2) extends <T>() => T extends A ? 1 : 2
      ? true
      : false
    : false;

type RawPropertyKey<Key extends PropertyKey> = Key extends string
  ? `${Key}`
  : Key extends number
    ? `${Key}` extends `${infer NumberValue extends number}`
      ? NumberValue
      : never
    : Key extends symbol
      ? Exclude<keyof Key, keyof symbol> extends never
        ? Key
        : never
      : never;

// An empty record is assignable to broad, patterned, and branded key spaces,
// but not to one concrete property-key identity.
export type SinglePropertyKey<Key extends PropertyKey> =
  true extends IsUnion<Key>
    ? never
    : Record<never, never> extends Record<Key, never>
      ? never
      : Same<Key, RawPropertyKey<Key>> extends true
        ? Key
        : never;

type SingleToken<Key extends Token> = SinglePropertyKey<Key>;

export type SingleSymbol<Key extends symbol> = SingleToken<Key>;
export type SingleName<Name extends string> = SingleToken<Name>;

/** One concrete scalar identity rather than a broad or alternative scalar space. */
export type SingleScalar<Value extends RawScalar> = [Value] extends [string]
  ? SinglePropertyKey<Value & string>
  : [Value] extends [number]
    ? SinglePropertyKey<Value & number>
    : [Value] extends [bigint]
      ? SingleName<`${Value & bigint}`> extends never
        ? never
        : `${Value & bigint}` extends `${infer BigIntValue extends bigint}`
          ? Same<Value, BigIntValue> extends true
            ? Value
            : never
          : never
      : [Value] extends [boolean]
        ? Same<Value, true> extends true
          ? Value
          : Same<Value, false> extends true
            ? Value
            : never
        : never;

// Raw literal types are canonical (`-0` is `0`, `0x1n` is `1n`), so equal keys
// coincide exactly with SameValueZero-equal scalars.
export type ScalarKey<Value> = Value extends string
  ? `s${Value}`
  : Value extends number
    ? `n${Value}`
    : Value extends bigint
      ? `b${Value}`
      : Value extends boolean
        ? `o${Value}`
        : never;
