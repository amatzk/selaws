# Result law

Result represents recoverable success or error with fail-fast composition.

Use Result when later work depends on earlier success or when one recoverable
error value should stop the current dependent path.

```ts
type Result<T, E> =
  Readonly<{ ok: true; value: T }> | Readonly<{ ok: false; error: E }>;
```

Constructors preserve the impossible generic axis as `never`.

## Data algebra

`map` transforms Ok.

`mapError` transforms Err.

`andThen` sequences a dependent Result-producing step.

`orElse` recovers from Err.

`flatten` removes one explicit nested Result layer.

`unwrapOr` returns Ok or an eager fallback.

`unwrapOrElse` returns Ok or evaluates a lazy fallback from the Err value.

```ts
const user = await loadUser(userId);

if (!user.ok) {
  return user;
}

return loadAccount(
  user.value.accountId,
);
```

Ordinary JavaScript branching is a first-class way to compose Result values.
It is also the boundary for side-effect-only observation; Result does not add
observer callbacks that return the unchanged carrier.

`Result.all` inspects already-materialized inputs in order and returns the
first Err object itself. Complete success preserves tuple positions. The output
contains only positional values: other properties of an input array are not
collected, and because TypeScript cannot list the positions of such an array, its
output type is an array of the element type.

## Match elimination

Result's Match branch universe is `Ok` (passes the success value) and `Err`
(passes the recoverable error value). `Result.match` conforms to the shared
[Match law](./match.md).

## Target-owned conversions

`Result.fromOption(option, onNone)` evaluates `onNone` only for None.

`Result.fromValidation(validation)` carries Invalid's complete non-empty issue
collection as one Result error value and preserves that collection object.

A Result error may itself be a domain-specific Variant. Result owns
success/error; Variant owns the closed error vocabulary.

## Abrupt capture

`attempt` captures one synchronous invocation boundary at the call site.

```ts
const parsed = attempt(
  () => JSON.parse(text) as unknown,
  (cause) => ({
    kind: "invalid-json" as const,
    cause,
  }),
);
```

A thunk whose return type has a visible callable `then` is rejected statically; a type
such as `unknown` hides one and leaves it to the runtime check below. An unconstrained
type parameter is rejected too, because it may be a Promise, so generic code captures a wrapper and projects it:

```ts
const decode = <T>(read: (text: string) => T, text: string): Result<T, string> =>
  Result.map(
    Result.attempt(() => ({ value: read(text) }), String),
    ({ value }) => value,
  );
```

The caller supplies an `unknown -> E` mapper. A returned Result or other
ordinary value is success data; capture does not flatten it.

After `read()` returns normally, `attempt` reads the returned value's `then` property
once. A callable `then` violates the synchronous boundary and raises
`TypeError("attempt() expects a synchronous thunk.")`. The returned Promise is not
observed, so its own rejection stays unhandled.

If that read itself throws, what it throws stays abrupt. The caller's thrown-value
mapper receives neither.

This observation establishes only the returned value's state at that boundary;
it does not guarantee that a mutable object, accessor, or Proxy cannot become
thenable later.

`attemptAsync` does not perform this synchronous pre-check. Native `await`
owns Promise-like assimilation, so an abrupt completion while reading or
assimilating `then` is captured by `attemptAsync` and passed to
`mapThrown`. Its successful payload follows native `Awaited` semantics.

Selaws does not provide reusable capture-wrapper factories. Keeping the capture
operation at the invocation site makes the abrupt-to-recoverable conversion
visible where it occurs.

Mapper throws and ordinary Result callback throws remain abrupt.

## Composition boundary

Dependent Result composition uses ordinary JavaScript control flow or
`andThen`. Async scheduling and awaiting remain owned by native `Promise`
(`Promise<Result<T, E>>`); see [SEMANTICS.md §8](../SEMANTICS.md#8-async-law).

## Recoverable-to-abrupt boundary

An Err does not throw merely because it exists. A caller that owns an abrupt
boundary throws explicitly:

```ts
const user = Result.unwrapOrElse(loaded, (error) => {
  throw new Error("user unavailable", { cause: error });
});
```
