declare const selawsTypeError: unique symbol;

// Not `0 extends 1 & T`: under a symbol, string, or object constraint the
// compiler reduces `1 & T` to never at declaration time, so any would pass.
export type IsAny<T> = (T extends never ? 1 : 0) extends 0 ? false : true;

/** Unsatisfiable diagnostic marker rendered directly in TypeScript errors. */
export interface SelawsTypeError<Message extends string> {
  readonly [selawsTypeError]: Message;
}
