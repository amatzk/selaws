export type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? (<T>() => T extends B ? 1 : 2) extends <T>() => T extends A ? 1 : 2
      ? true
      : false
    : false;

export type Assert<T extends true> = T;

export type IsNever<T> = [T] extends [never] ? true : false;

export type Extends<Left, Right> = Left extends Right ? true : false;

/** The `any` that untyped input really arrives as. */
export type Untyped = ReturnType<typeof JSON.parse>;
