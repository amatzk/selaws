import type { IsAny, SelawsTypeError } from "./diagnostic.js";

type ExtraKeys<Value extends readonly unknown[]> = Value extends unknown
  ? Exclude<keyof Value, keyof (readonly [...Value])>
  : never;

/** The collector promises positional values, not arbitrary array properties. */
export type PositionArrayInput<Value extends readonly unknown[]> =
  IsAny<Value> extends true
    ? never
    : true extends (Value extends unknown[] ? true : false)
      ? SelawsTypeError<"all() requires a readonly array or tuple (pass an array literal or use 'as const').">
      : [ExtraKeys<Value>] extends [never]
        ? unknown
        : SelawsTypeError<"all() accepts only positional array elements, not arrays with extra properties.">;
