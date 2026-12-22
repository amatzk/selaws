# Option law

Option represents explicit presence or reasonless absence.

Use Option when callers only need to distinguish “a value exists” from “no
value exists”.

```ts
type Some<T> = Readonly<{
  some: true;
  value: T;
}>;

type None = Readonly<{
  some: false;
}>;

type Option<T> = Some<T> | None;
```

If the absent branch needs a diagnostic reason, use Result or a domain-specific
Variant instead of placing hidden meaning behind None.

## Presence

`Some(value)` means a value is present, including `undefined` or `null`
when explicitly wrapped. `None` carries no diagnostic reason.

Constructors preserve this distinction:

```text
some(undefined)           => Some(undefined)
fromUndefined(undefined)  => None
fromUndefined(null)       => Some(null)
fromNullable(undefined)   => None
fromNullable(null)        => None
```

Falsy values such as `0`, `false`, and `""` remain present.

```ts
const maybeName = Option.fromUndefined(row.name);

const label = Option.match(maybeName, {
  some: (name) => name,
  none: () => "Anonymous",
});
```

## Match elimination

Option's Match branch universe is `Some` (passes the present value) and `None`
(nullary, zero arguments). `Option.match` conforms to the shared
[Match law](./match.md).

## Composition

`map` transforms Some.

`andThen` sequences presence-dependent work.

`orElse` evaluates fallback only for None.

`flatten` removes one explicit nested Option layer.

`filter` keeps a present value only when its predicate accepts it.

`all` combines already-materialized Options. It preserves tuple position when
every input is Some; any None produces None. The output contains only positional
values: other properties of an input array are not collected, and because
TypeScript cannot list the positions of such an array, its output type is an
array of the element type.

```ts
const pair = Option.all([maybeFirst, maybeLast]);
```

## Projection and ordinary observation

Side-effect-only observation stays in ordinary JavaScript control flow:

```ts
if (option.some) {
  observe(option.value);
}
```

Option does not add a fluent observation callback law.

`unwrapOr` and `unwrapOrElse` leave Option by choosing a fallback value.
`Option.unwrapOr(option, undefined)` projects None to that JavaScript sentinel.
