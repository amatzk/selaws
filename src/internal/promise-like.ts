import type { IsAny, SelawsTypeError } from "./diagnostic.js";

type BroadFunction = FunctionConstructor["prototype"];

type HasCallableThen<T> = T extends object
  ? "then" extends keyof T
    ? Extract<T["then"], BroadFunction> extends never
      ? false
      : true
    : false
  : false;

export type NotPromiseLike<T> =
  IsAny<T> extends true
    ? T
    : true extends (T extends unknown ? HasCallableThen<T> : never)
      ? SelawsTypeError<"Result.attempt() expects a synchronous thunk; use attemptAsync() for Promise-like returns.">
      : T;
