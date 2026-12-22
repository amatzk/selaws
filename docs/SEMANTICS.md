# Selaws semantics

Selaws is one distribution package containing eight independent semantic
owners. Package co-location does not merge their laws.

| Owner      | Question                                                                  | Law                                        |
| ---------- | ------------------------------------------------------------------------- | ------------------------------------------ |
| Identity   | What scalar value is this?                                                | [laws/identity.md](./laws/identity.md)     |
| Evidence   | What stable fact is established about this scalar?                        | [laws/evidence.md](./laws/evidence.md)     |
| Vocabulary | Which scalar belongs to this finite universe?                             | [laws/vocabulary.md](./laws/vocabulary.md) |
| Protocol   | Which labeled state transitions are admissible?                           | [laws/protocol.md](./laws/protocol.md)     |
| Variant    | Which closed labeled alternative is this, and what payload does it carry? | [laws/variant.md](./laws/variant.md)       |
| Option     | Is a value present?                                                       | [laws/option.md](./laws/option.md)         |
| Validation | Which independently available checks have issues?                         | [laws/validation.md](./laws/validation.md) |
| Result     | Did a recoverable computation succeed?                                    | [laws/result.md](./laws/result.md)         |

Shared cross-owner laws: [Match](./laws/match.md) and
[Declaration compatibility](./laws/declaration-compatibility.md).
Application patterns live in [GUIDE.md](./GUIDE.md).

## 1. Semantic selection law

Choose an owner by the meaning the application needs, not by implementation
shape. Sum-shaped carriers have distinct laws:

```text
Variant    closed alternative identity + correlated payload
Option     presence / reasonless absence
Validation independent issue accumulation
Result     recoverable success / fail-fast error
```

Vocabulary owns exact finite scalar membership and frozen enumeration; Protocol
begins only when an admissible labeled transition relation is needed. Carrying
one owner's value inside another never transfers the second owner's laws.

## 2. Ownership law

Each primitive owns one dominant meaning. Cross-owner conversions live on the
target owner because the conversion introduces the target meaning:
`Result.fromOption`, `Result.fromValidation`, `Validation.fromOption`, and
`Validation.fromResult`.

Besides these conversions one owner uses another in one case: a declaration that
introduces a finite set of scalars exposes that set as a Vocabulary. These sets are
the `states` and `labels` of a Protocol and the `tags` of a Variant family.
Identity, Evidence, Vocabulary, and Option use no other owner.

Each owner's operations are exposed through one frozen facade object
(`Identity` + `Identity.shared`, `Evidence` + `Evidence.shared`, `Vocabulary`,
`Protocol`, `Variant`, `Option`, `Validation`, `Result`) shared identically by
the root and focused entry points. Freezing a facade does not freeze carrier
values returned by its operations. Every public type is an owner, a member of its
owner's namespace, or `Scalar`.

## 3. Composition law

Owners compose through ordinary typed values while keeping responsibility
boundaries intact:

- `Identity + Evidence`: a scalar has at most one identity and any set of facts; establishing a fact never replaces the identity.
- `Result<T, Variant>`: Result owns recoverable control; Variant owns the closed error vocabulary.
- `Validation -> Result`: independent issues accumulate first, then cross into fail-fast flow via `Result.fromValidation`.
- `Variant + Protocol`: Variant owns event payloads; Protocol uses the scalar tag as a transition label.
- `Promise<Result<T, E>>`: Promise owns scheduling; Result owns recoverable success/error data.

## 4. Match law

Match is the shared elimination law for `Option.match`, `Result.match`,
`Validation.match`, and the `match` of a Variant family. It introduces no root export,
dispatcher, or `selaws/match` subpath. Every realization enforces typed
totality, one read of the selected handler, owner-defined payload arity,
receiver neutrality (§7), and completion transparency. See
[laws/match.md](./laws/match.md) for the full contract.

## 5. Representation law

Identity and Evidence return the original immutable scalar
(`string | number | bigint | boolean | symbol`). Protocol and Vocabulary
snapshot finite scalar declarations into private runtime structures. Variant
values are ordinary tagged objects (`{ tag }` or `{ tag, value }`) with no
runtime brand. Option, Validation, and Result use ordinary unfrozen structural
objects and arrays. Transparent representation is not permission to bypass an
owner's typed formation laws.

## 6. Declaration compatibility law

Identity, Evidence, and nominal Variant default to declaration-owned
`unique symbol` tokens (`same static token type => compatible`, description text
non-semantic). Cross-package structural compatibility requires explicit opt-in
(`Identity.shared.*`, `Evidence.shared.*`, `Variant.shared`) under one literal
string contract. `Variant.structural` omits nominal family
identity while retaining closed case correlation and total Match. See
[laws/declaration-compatibility.md](./laws/declaration-compatibility.md).

## 7. Completion and callback law

All Selaws inbound callbacks (transformation, recovery, fallback, predicate,
conversion, and Match handlers) and all Selaws outbound callables
(Identity/Evidence formations, `Vocabulary.has`,
`Protocol.define(...).{allows,targets}`, and the `make.*` and `match` of a
Variant family)
are **receiver-neutral (`this: void`)**:

- Selaws never supplies a carrier, facade, or handler object as `this`.
- Inbound callbacks that require a specific `this` receiver are rejected
  statically; explicitly `.bind()`-bound functions keep their native JavaScript
  binding at runtime.
- Outbound callables can be destructured or passed directly as higher-order
  callbacks (e.g., `Option.filter(opt, Status.has)`) without losing behavior.

Every inbound callback, Match handlers included, is typed by one rule:

- **Input.** The parameter type is the payload type of the carrier. Neither the
  expected result type nor the callback's own annotation changes it.
- **Output.** The result type is the union of what the callbacks return. A
  generic callback is instantiated at its payload type. An overloaded callback
  contributes the return type of every overload, because which overload runs is
  not visible in its type. TypeScript exposes the last eight: beyond seven overloads it
  contributes `unknown`, unless the eighth-last and seventh-last are identical, which
  reads like a shorter list.
- **Expected type.** An expected result type gives literals their context and is
  checked against the output; it is never assumed.
- **`any`.** A callback that returns `any` contributes `any`; a sequencing step
  (`andThen`, `orElse`) that returns `any`, or is itself `any`, contributes `unknown`
  payloads. Any other callback that is itself `any` contributes the expected type, or
  `unknown` without one. None becomes `never`.

TypeScript limits what this rule can accept; each case below is rejected, never
mistyped:

- A sequencing step is inferred from one signature. An overloaded step whose
  applicable overload is not the last one, or a union of steps with different
  results, needs `(value) => step(value)`.
- An expected type does not reach a literal returned by an `async` callback,
  or a literal inside the array given to `*.all` or `Validation.struct` (as with
  `Promise.all`); write `as const` there.
- An expected type does not reach a literal two operations deep inside a step's callback,
  as in `andThen(r, () => mapError(ok({ kind: "x" }), f))`; annotate the callback's
  return type.
- An expected type does not decide the type argument of a generic call inside a step's
  result, as in `andThen(o, (id) => some(parse(id)))`; write `parse<User>(id)`.
- Under an expected type, a method of an object literal that a callback returns cannot
  read the object through `this`; annotate the callback's return type.
- An expected type written with the type parameter that the step returns, as in
  `(step: () => R): Option<Option.Value<R>> => Option.andThen(o, step)`, rejects the step;
  store the result in a `const` first.

Explicit type arguments replace this inference: the callback is then checked only
by TypeScript's own assignability, which accepts an overloaded function when one
overload fits. Annotate the callback or the result instead. The same assignability
lets an operation that is overloaded itself, such as `Option.filter` or
`Result.attempt`, be assigned to a function type that promises a narrower result than
they return, or that supplies other arguments: `options.map(Option.filter)` compiles
and throws. Wrap an overloaded operation in an arrow function to have the call checked.

Ordinary callbacks follow JavaScript completion semantics: thrown exceptions
remain abrupt and returned Promises remain native Promises. Side-effect-only
observation stays in ordinary JavaScript control flow. Only `Result.attempt`
and `Result.attemptAsync` translate caller throws/rejections into `Err`;
`attempt`'s own post-return `then` check raises a Result-owned `TypeError`
rather than calling `mapThrown`.

## 8. Async law

Native `Promise` owns scheduling, awaiting, and rejection
(`Promise<Result<T, E>>`, `Promise<Option<T>>`, `Promise<Validation<T, E>>`).
Selaws defines no `AsyncResult` wrapper, generator runtime, scheduler, retry
policy, or cancellation model.

## 9. Information law

Conversions preserve information according to the target contract and are not
general inverses:

- `Option` `None` gains an error/issue only via `Result.fromOption` or `Validation.fromOption`.
- `Result.fromValidation` preserves `Invalid`'s entire non-empty `issues` tuple as one `Err` value.
- `Validation.fromResult` turns one `Err` value into one issue, even if `Err` is an array.
- `Option.unwrapOr(option, undefined)` identifies `Some(undefined)` with `None`; `null` likewise.
- Variant payloads stay correlated with their case; Protocol labels stay part of triple identity.

## 10. Snapshot law

`Vocabulary.define`, `Protocol.define`, and `Variant.{define,shared,structural}`
snapshot caller-provided declaration tuples into immutable runtime state; later
mutation of caller arrays never affects the defined declaration. Typed
declarations require finite readonly tuples (and concrete raw literals for
Vocabulary, Protocol, Variant case names, and `Validation.struct` keys).
Vocabulary members, Protocol triples, Variant case names, and `Validation.struct`
keys reject duplicates statically and at runtime. A declaration tuple carrying
extra properties is rejected statically; its entries are read by position only.

## 11. TypeScript and runtime trust model

Selaws separates runtime-enforced boundaries from TypeScript-trusted boundaries
into four tiers:

| Tier                             | Scope                                                                                                                          | Runtime guarantee                                                                                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Declaration snapshots         | `Vocabulary.define`, `Protocol.define`, `Variant.{define,shared,structural}`, `Validation.struct`, Identity/Evidence factories | Validates token/contract kind, array and entry shape, scalar/string-key grammar, and uniqueness. Definitions are frozen snapshots. `Validation.struct` trusts each entry's Validation.                 |
| 2. Variant tags                  | `match` of a Variant family                                                                                                    | Rejects a tag that the family does not declare.                                                                                                                                                        |
| 3. Explicit abrupt boundaries    | `Result.attempt`, `Result.attemptAsync`                                                                                        | `attempt` reads the returned value's `then` once and rejects a function; `attemptAsync` delegates assimilation to native `await`.                                                                      |
| 4. Trusted TypeScript boundaries | `Option`/`Result`/`Validation` combinators, `*.match`, `*.all`, erased payloads                                                | Trusts TypeScript carrier and handler types, and arrays (`*.all` and issue operations read positions `0..length-1` by index). Does not reify erased schemas, authorization, freshness, or persistence. |

Static nominal distinctions do not invent distinct runtime values: TypeScript
enums, `unique symbol` values (as data keys rather than declaration tokens),
and phantom-branded primitives erase to raw scalars, so exact-equality
declarations (`Vocabulary`, `Protocol`, `Variant` case names,
`Validation.struct` keys) require raw literals. Assertions, `any`, and unsound
mutable aliasing over readonly views can violate Tier 4 guarantees; formation
APIs centralize honest introduction, and representation-changing operations
(such as `-0` canonicalization in `Set`/`Map`) require re-establishing affected
Evidence.

Every `~selaws.*` property exists only in types. Reading one yields `undefined`, so a
comparison or access through it proves nothing; go through the owner's operations.
TypeScript also gives a `void` result and an `object` no overlap with any carrier, and
an enum none with another enum, with a string-mapping type such as
`Uppercase<string>`, or, in TypeScript 6, with a branded literal, whichever of the two
is the carrier. The runtime value may still belong to the carrier, but a checked
formation of any of them is typed as only `undefined`. Widen such a value to `unknown`
or its scalar type first.

`++` and `--` leave the type of a variable unchanged, so a `let` of an Identity or
Evidence type keeps it although the number was never formed (`+= 1` is rejected). Hold
formed values in `const` or `readonly` positions.

TypeScript takes every Identity and Evidence value to be truthy, although `false`, `0`,
`0n`, and `""` can be formed: `flag && "yes"` is typed `"yes"` and may be `false`. Write
`flag ? "yes" : false`.
