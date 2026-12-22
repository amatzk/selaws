# Selaws API

Public-surface index. For patterns and composition, see [GUIDE.md](./GUIDE.md).
For normative laws and trust boundaries, see [SEMANTICS.md](./SEMANTICS.md) and
[docs/laws/](./laws/).

## Compile-time diagnostics

Invalid static calls fail with `... & SelawsTypeError<"...">` naming the
violated rule (mutable declaration, open-length array, duplicate member,
non-unique symbol, etc.). `SelawsTypeError` is internal and its message text is
not a stable API.

A token, contract, or declaration typed `any` is rejected (`never`) at
Identity/Evidence factories, `Vocabulary.define`, `Protocol.define`,
`Variant.{define,shared,structural}`, and `Validation.struct`. Carriers
and collections typed `any` are read as carrying `unknown` payloads; callbacks
typed `any` follow [SEMANTICS.md §7](./SEMANTICS.md#7-completion-and-callback-law).

## Root: `selaws`

Runtime facades (all frozen, identical to focused entries; returned carrier
values are unfrozen):

```text
Identity  Evidence  Vocabulary  Protocol  Variant  Option  Validation  Result
```

Every exported type is one of these names, a member of one of them such as
`Option.Some`, or `Scalar`:

```text
Identity<T, Id>          Identity.{Open, Checked, Value}
Evidence<T, Id>          Evidence.{Open, Checked, Value}
Vocabulary<Members>
Protocol<Transitions>    Protocol.{Transition, Targets}
                         Variant.{Value, Case, Family, Tagged, UnitSpec, PayloadSpec}
Option<T>                Option.{Some, None, Value}
Validation<T, E>         Validation.{Valid, Invalid, Value, Issue}
Result<T, E>             Result.{Ok, Err, Value, Error}
```

Generic operation names (`map`, `match`, `define`) live on focused subpaths or
owner facades, not as root functions. There is no root `Match`
export or `selaws/match` subpath; see [laws/match.md](./laws/match.md).

Application code mostly writes the owner itself and its `Value`. The remaining
members name the parts of a declaration, for generic code and emitted `.d.ts`.

## `selaws/identity`

- **Types**: `Scalar`, `Identity<T, Id>`, `Identity.Open<T, Id>`, `Identity.Checked<T, Id>`, `Identity.Value<Declaration>`
- **Runtime**: `Identity` (`string`, `number`, `bigint`, `boolean`, `symbol`, `shared.*`)
- **Law**: [laws/identity.md](./laws/identity.md), [laws/declaration-compatibility.md](./laws/declaration-compatibility.md)

Local factories require one `unique symbol`; `Identity.shared.*` requires one
literal string contract. Without a predicate a factory returns an `Identity.Open`
(accepts its carrier, throws `TypeError` outside it); with one, an
`Identity.Checked` (accepts any input, returns `undefined` on rejection). Neither
accepts a value that already has another identity.

## `selaws/evidence`

- **Types**: `Scalar`, `Evidence<T, Id>`, `Evidence.Open<T, Id>`, `Evidence.Checked<T, Id>`, `Evidence.Value<Declaration>`
- **Runtime**: `Evidence` (`string`, `number`, `bigint`, `boolean`, `symbol`, `shared.*`)
- **Law**: [laws/evidence.md](./laws/evidence.md), [laws/declaration-compatibility.md](./laws/declaration-compatibility.md)

A predicate declares an `Evidence.Checked`, which returns `undefined` on rejection.
The literal `true` in its place declares an `Evidence.Open`, the owner's own establishment
operation. Both preserve existing Identity and Evidence on the same scalar;
`UserId & Evidence.Value<typeof NonEmpty>` names the combined type.

## `selaws/vocabulary`

- **Types**: `Vocabulary`
- **Runtime**: `define`, `Vocabulary` (`Vocabulary.define`)
- **Law**: [laws/vocabulary.md](./laws/vocabulary.md)

Snapshots a finite readonly tuple of distinct raw literal scalars into frozen
`values` and receiver-neutral `has(value)` (`SameValueZero` type guard).

## `selaws/protocol`

- **Types**: `Protocol<Transitions>`, `Protocol.Transition`, `Protocol.Targets<Relation, From, Label>`
- **Runtime**: `define`, `Protocol` (`Protocol.define`)
- **Law**: [laws/protocol.md](./laws/protocol.md)

Snapshots a finite readonly tuple of readonly `[from, label, to]` raw literal
triples into the Vocabularies `states` and `labels`, frozen `targets(from, label)`
(typed `Protocol.Targets`), and boolean `allows(from, label, to)`.

## `selaws/variant`

- **Types**: `Variant.Value<Family>`, `Variant.Case<Value, Name>`, `Variant.Family<Token, Specs>`, `Variant.Tagged<Token, Specs, Name>`, `Variant.UnitSpec`, `Variant.PayloadSpec<T>`
- **Runtime**: `define`, `shared`, `structural`, `payload`, `unit`, `Variant` (the same operations)
- **Law**: [laws/variant.md](./laws/variant.md), [laws/match.md](./laws/match.md), [laws/declaration-compatibility.md](./laws/declaration-compatibility.md)

Snapshots a finite readonly tuple of `[caseName, Variant.unit | Variant.payload<T>()]`
into an immutable family exposing the Vocabulary `tags`, `make.<case>(...)`, and total
`match(value, handlers)`.

## `selaws/option`

- **Types**: `Option<T>`, `Option.Some<T>`, `Option.None`, `Option.Value<O>`
- **Runtime**: `Option` facade + standalone `some`, `none`, `match`, `map`, `andThen`, `orElse`, `flatten`, `filter`, `unwrapOr`, `unwrapOrElse`, `all`, `fromUndefined`, `fromNullable`
- **Law**: [laws/option.md](./laws/option.md), [laws/match.md](./laws/match.md)

| Group           | Operations                                      |
| --------------- | ----------------------------------------------- |
| Formation       | `some`, `none`, `fromUndefined`, `fromNullable` |
| Elimination     | `match`, or narrowing by `option.some`          |
| Composition     | `map`, `andThen`, `orElse`, `flatten`, `filter` |
| Fallback & exit | `unwrapOr`, `unwrapOrElse`                      |
| Collection      | `all` (tuple or array)                          |

## `selaws/validation`

- **Types**: `Validation<T, E>`, `Validation.Valid<T>`, `Validation.Invalid<E>`, `Validation.Value<V>`, `Validation.Issue<V>`
- **Runtime**: `Validation` facade + standalone `valid`, `invalid`, `match`, `map`, `mapIssue`, `unwrapOr`, `unwrapOrElse`, `all`, `struct`, `fromOption`, `fromResult`
- **Law**: [laws/validation.md](./laws/validation.md), [laws/match.md](./laws/match.md)

| Group              | Operations                                                                   |
| ------------------ | ---------------------------------------------------------------------------- |
| Formation          | `valid`, `invalid` (requires ≥1 issue)                                       |
| Elimination        | `match`, or narrowing by `validation.valid`                                  |
| Mapping & fallback | `map`, `mapIssue`, `unwrapOr`, `unwrapOrElse`                                |
| Accumulation       | `all` (tuple or array), `struct` (finite readonly `[key, Validation]` tuple) |
| Conversion         | `fromOption`, `fromResult`                                                   |

## `selaws/result`

- **Types**: `Result<T, E>`, `Result.Ok<T>`, `Result.Err<E>`, `Result.Value<R>`, `Result.Error<R>`
- **Runtime**: `Result` facade + standalone `ok`, `err`, `match`, `map`, `mapError`, `andThen`, `orElse`, `flatten`, `unwrapOr`, `unwrapOrElse`, `all`, `fromOption`, `fromValidation`, `attempt`, `attemptAsync`
- **Law**: [laws/result.md](./laws/result.md), [laws/match.md](./laws/match.md)

| Group             | Operations                                        |
| ----------------- | ------------------------------------------------- |
| Formation         | `ok`, `err`                                       |
| Elimination       | `match`, or narrowing by `result.ok`              |
| Composition       | `map`, `mapError`, `andThen`, `orElse`, `flatten` |
| Fallback          | `unwrapOr`, `unwrapOrElse`                        |
| Collection        | `all` (ordered fail-fast; tuple or array)         |
| Conversion        | `fromOption`, `fromValidation`                    |
| Abrupt boundaries | `attempt`, `attemptAsync`                         |
