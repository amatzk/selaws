# Selaws API

This document is the public-surface index. For design guidance and complete
examples, see [GUIDE.md](./GUIDE.md). Normative behavior is defined in
[SEMANTICS.md](./SEMANTICS.md) and the owner/shared laws under
[docs/laws](./laws/).

## Compile-time diagnostics

An argument that violates an operation's static contract is rejected by the
type of its parameter. The compiler reports that parameter as
`... & SelawsTypeError<"...">`, and the message names the violated rule (for
example a mutable array, an open-length array, a duplicate member, or a token
that is not a single `unique symbol`). `SelawsTypeError` is an internal
marker that cannot be imported or constructed, and its message wording is not a
stable API.

An argument typed `any` is rejected rather than accepted at the identity and
evidence factories, `Vocabulary.define`, `Protocol.define`, `Variant.define`,
`Variant.shared`, `Variant.structural`, `VariantFamily.match` handlers,
`Validation.struct`, and the `all` collectors; the compiler reports it as
`never`.

## Root: `selaws`

The root exposes owner facades and principal carrier types so mixed-owner
application code can keep ownership visible.

Runtime values:

```text
identity
evidence
Vocabulary
Protocol
Variant
Option
Validation
Result
```

Principal types:

```text
Scalar
Identity
Evidence
Vocabulary
Protocol
Variant

Option
Some
None
OptionValue

Validation
Valid
Invalid
ValidationIssues
ValidationValue
ValidationIssue

Result
Ok
Err
ResultValue
ResultError
```

Generic operation names such as `map`, `match`, `define`, and `Next` are
not exported as root-level functions. They belong to focused subpaths or to the
corresponding facade. Every facade, including `identity.shared` and
`evidence.shared`, is a frozen object shared by the root and its focused entry;
the carrier values its operations return are not frozen.

```ts
import { Option, Result } from "selaws";

const maybe = Option.some(1);
const success = Result.ok(1);
```

Result's explicit JavaScript control boundaries are available as
`Result.attempt`, `Result.attemptAsync`, and `Result.orThrow` on the
owner-qualified facade. The same operations remain standalone exports from
`selaws/result` for focused imports.

## Named declaration surfaces

Focused entries export names used by TypeScript when emitting consumer
declarations. Those names describe existing factory and value contracts;
they do not introduce additional formation operations. Prefer the
owner-qualified projection types and factories in ordinary application code.

## Shared Match law

Match is a first-class shared elimination law, not a public namespace or
dispatcher. There is no root `Match` export and no `selaws/match` entry point.

The public realizations stay on the semantic owner that defines the branch
universe:

```text
Option.match
Result.match
Validation.match
VariantFamily.match
```

All four require typed total handling of the owner's branches. The selected
handler must be an own data-function property; Match does not consult selected
accessors or prototypes and does not read unselected handlers. The selected
function is invoked once without a library-defined `this` receiver and keeps
ordinary return, throw, or Promise completion.

The owner remains responsible for branch meaning and any extra runtime
validation. Variant therefore retains family-specific runtime representation
checks that fixed structural carriers do not share.

See [the Match law](./laws/match.md) for the normative cross-owner contract.

## `selaws/identity`

Exports:

```text
Scalar
Identity
LocalOpenIdentity
LocalCheckedIdentity
SharedOpenIdentity
SharedCheckedIdentity
defineIdentity
identity

identity.string
identity.number
identity.bigint
identity.boolean
identity.symbol
identity.shared.string
identity.shared.number
identity.shared.bigint
identity.shared.boolean
identity.shared.symbol
identity.define
identity.Value
```

### Local formation and explicit shared contracts

```ts
const userIdKey: unique symbol = Symbol("UserId");
const UserId = identity.string(userIdKey);
type UserId = identity.Value<typeof UserId>;

const id = UserId("u_1");
```

Local carrier factories require one narrow symbol token. Without a predicate, a
correctly typed carrier is formed directly and unknown input is checked for the
correct scalar kind. With a predicate, formation can return `undefined`.

```ts
const portKey: unique symbol = Symbol("Port");
const Port = identity.number(
  portKey,
  (value) =>
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 65_535,
);
```

Intentional cross-package structural compatibility is explicit:

```ts
const SharedUserId =
  identity.shared.string(
    "example.domain/UserId@1",
  );
```

Shared factories require one concrete literal string contract. See
[Declaration compatibility](./laws/declaration-compatibility.md).

### `defineIdentity`

`defineIdentity<T>()(token, build)` supplies a private `mint` function to the
declaration callback. Use it when the declaring module needs a custom formation
API rather than one scalar factory function.

## `selaws/evidence`

Exports:

```text
Scalar
Evidence
LocalFact
SharedFact
defineFact
evidence

evidence.string
evidence.number
evidence.bigint
evidence.boolean
evidence.symbol
evidence.shared.string
evidence.shared.number
evidence.shared.bigint
evidence.shared.boolean
evidence.shared.symbol
evidence.define
evidence.Proven
```

Every Evidence factory requires a predicate.

```ts
const nonEmptyKey: unique symbol = Symbol("NonEmpty");

const NonEmpty = evidence.string(
  nonEmptyKey,
  (value) => value.length > 0,
);

const checked = NonEmpty(value);
// proven value | undefined
```

Successful establishment preserves identity and previously established evidence
on the same scalar.

`evidence.Proven<typeof Fact, Value>` applies a fact declaration's evidence
type to an already compatible scalar type.

`defineFact<T>()(token, build)` is the declaration-owned form. Its callback
receives the private establishment function.

## `selaws/vocabulary`

```text
Vocabulary
define
Vocabulary.define
```

```ts
const Status = Vocabulary.define(["open", "closed"]);
type Status = (typeof Status.values)[number];

declare const input: unknown;
if (Status.has(input)) {
  // input: "open" | "closed"
}
```

The definition snapshots an exact finite readonly scalar tuple and returns
immutable `values` and a membership type guard `has` using SameValueZero.
Duplicate members are rejected by the type of a typed declaration (for example
`["open", "open"]` or `[0, -0]`) and at runtime under SameValueZero. The tuple's exact positional
types and the set's positive/negative narrowing are preserved. It adds no
nominal identity, payload or transition semantics. See
[the Vocabulary law](./laws/vocabulary.md).

## `selaws/protocol`

Types:

```text
State
Label
Transition
States
Labels
Next
Protocol
ProtocolRelation
```

Runtime exports:

```text
define
Protocol
Protocol.define
```

### Define a relation

```ts
const transitions = [
  ["pending", "pay", "paid"],
  ["pending", "cancel", "cancelled"],
] as const;

const OrderProtocol =
  Protocol.define(transitions);
```

`Protocol.define` snapshots one exact finite relation of readonly
`[from, label, to]` triples into an immutable membership relation. Typed
declarations require a finite readonly outer tuple, readonly triples, and one
raw literal string, number, bigint or boolean in each source/label/target
position. Symbol types and nominal enum members cannot guarantee exact typed
runtime equality.
Phantom brands on the same primitive do not create additional Protocol
identities. Broad-length arrays, relation unions, and broad scalar member types
are outside the typed Protocol grammar. JavaScript callers still receive runtime shape/scalar
validation and concrete snapshot semantics.

### Static projections

```ts
import type { Labels, Next, States } from "selaws/protocol";

type State =
  States<typeof transitions>;

type Label =
  Labels<typeof transitions>;

type AfterPay =
  Next<
    typeof transitions,
    "pending",
    "pay"
  >;
// "paid"
```

`States` contains source and target identifiers that occur in the exact
relation. `Labels` contains its declared labels. `Next` projects exactly the
targets in that same relation for a source/label pair. For union-valued source
or label types, it contains targets of at least one matching pair, not targets
admissible for every pair. These projections do not treat a broad relation type
as an upper approximation.

### Runtime membership and projections

`protocol.states` and `protocol.labels` expose frozen, deduplicated
relation projections. `protocol.targets(from, label)` returns a frozen
array of admissible targets (possibly empty), with element type `Next`.
These expose only identifiers occurring in the relation, not a separate
state universe.

```ts
OrderProtocol.allows(
  "pending",
  "pay",
  "paid",
);
// boolean
```

`allows` tests one concrete triple. It returns a boolean rather than a
target-narrowing type predicate. The relation may be nondeterministic.

Protocol does not store current state or perform a transition.

## `selaws/variant`

Types:

```text
Variant
VariantFamily
UnitSpec
PayloadSpec
UnitCase
PayloadCase
```

Runtime exports and facade members:

```text
define
shared
structural
payload
unit
Variant

Variant.define
Variant.shared
Variant.structural
Variant.payload
Variant.unit
Variant.Value
Variant.Case
```

### Declare a family

```ts
const messageKey: unique symbol = Symbol("Message");

const Message = Variant.define(messageKey, [
  ["quit", Variant.unit],
  ["write", Variant.payload<string>()],
]);

type Message =
  Variant.Value<typeof Message>;
```

`Variant.Value<Family>` projects only from a Selaws Variant family declaration
type; a lookalike object with a `make` property is not enough. The projection
witness is type-only and does not add runtime family properties.

`Variant.define` accepts one finite readonly tuple of `[caseName, caseSpec]`
entries, snapshots that tuple, and returns an immutable family with:

```text
family.tags
family.make.<case>(...)
family.match(value, handlers)
```

`Variant.unit` declares a nullary case.
`Variant.payload<T>()` declares a case carrying exactly one typed payload.
Case names must be concrete runtime string literals. A phantom brand does not
create another runtime case-name key. The outer declaration tuple and each
case-entry pair must be readonly. Duplicate names and broad-length or union
declaration lists are outside the typed grammar.

`Variant.Value<Family>` extracts the complete tagged value union. The
top-level type `Variant<Family>` is the equivalent carrier type.

`Variant.Case<Value, Name>` extracts one named member from an exported Variant
value union while preserving that member's payload and family identity:

```ts
type Write =
  Variant.Case<Message, "write">;
```

### Construct and eliminate

```ts
const value =
  Message.make.write("hello");

const length = Message.match(value, {
  quit: () => 0,
  write: (text) => text.length,
});
```

Typed `match` requires exactly the complete family handler-key set: missing
and undeclared keys are rejected statically, including on prebuilt handler
objects. Runtime Match still resolves only the selected handler and does not
enumerate keys. At runtime, the
Variant value must carry its tag as an own data property; payload cases must
also carry their payload as an own data `value` property. The selected tag must
belong to the declaration, and the selected handler must be an own data-function
property.

`Variant.define` requires a declaration-owned narrow symbol token.
`Variant.shared` requires an explicit concrete string interoperability
contract. Shared families remain structurally compatible across duplicate
package copies only when the contract and exact family signature agree.
`Variant.structural(entries)` deliberately omits nominal family identity. It
uses the same declaration grammar, constructors, tags and Match; its value
type is the ordinary structural tagged union. It does not establish a named
shared contract.

## `selaws/option`

Types:

```text
Some
None
Option
OptionValue
```

Runtime exports and facade members:

```text
some
none
isSome
isNone
match
map
andThen
orElse
flatten
filter
unwrapOr
unwrapOrElse
all
fromUndefined
fromNullable
toUndefined
toNullable
Option
```

Operation groups:

| Group | Operations | Meaning |
| --- | --- | --- |
| Formation | `some`, `none`, `fromUndefined`, `fromNullable` | create explicit presence/absence |
| Narrowing/elimination | `isSome`, `isNone`, `match` | inspect the branch |
| Composition | `map`, `andThen`, `orElse`, `flatten`, `filter` | transform while preserving Option meaning |
| Fallback | `unwrapOr`, `unwrapOrElse` | leave Option with an explicit fallback |
| Collection | `all` | combine already-materialized Options |
| JS boundary | `toUndefined`, `toNullable` | project None to a conventional JS sentinel |

`OptionValue<O>` extracts the Some payload type.

`some(undefined)` is Some; `fromUndefined(undefined)` is None.

`Option.all` preserves finite tuple positions. Typed input arrays must be
readonly; broad `readonly Option<T>[]` inputs remain valid.

Side-effect-only observation uses ordinary JavaScript branching rather than a
public `inspect` helper.

## `selaws/validation`

Types:

```text
Valid
Invalid
Validation
ValidationIssues
ValidationValue
ValidationIssue
```

Runtime exports and facade members:

```text
valid
invalid
isValid
isInvalid
match
map
mapIssue
unwrapOr
unwrapOrElse
all
struct
fromOption
fromResult
Validation
```

Operation groups:

| Group | Operations | Meaning |
| --- | --- | --- |
| Formation | `valid`, `invalid` | construct valid data or non-empty issues |
| Narrowing/elimination | `isValid`, `isInvalid`, `match` | inspect the branch |
| Mapping | `map`, `mapIssue` | transform values or every issue |
| Fallback | `unwrapOr`, `unwrapOrElse` | leave Validation with an explicit fallback |
| Accumulation | `all`, `struct` | combine independent available checks |
| Conversion | `fromOption`, `fromResult` | introduce Validation meaning at an explicit boundary |

`ValidationIssues<E>` is a non-empty readonly tuple type.

`ValidationValue<V>` extracts the Valid payload.
`ValidationIssue<V>` extracts one issue type.

`Validation.all` preserves finite tuple positions. Typed input arrays must be
readonly and have only positional array type information; broad readonly
Validation arrays remain valid. `Validation.struct` accepts one
finite readonly tuple of readonly `[key, Validation]` entries, preserves those
raw string literal keys, and accumulates issues in entry order. Symbol types
are not exact runtime keys. JavaScript callers may still use concrete symbols.
Phantom brands
do not create additional runtime property keys. Directly mutable outer or inner
tuples, duplicate keys, broad keys, and broad-length declarations are outside
the typed grammar. Readonly views over separately mutable aliases
remain subject to the package TypeScript trust model.

`Validation.fromResult` turns one Err value into one Validation issue even
when that Err value is itself an array.

## `selaws/result`

Types:

```text
Ok
Err
Result
ResultValue
ResultError
```

### Result data algebra

Runtime exports and Result facade members:

```text
ok
err
isOk
isErr
match
map
mapError
andThen
orElse
flatten
unwrapOr
unwrapOrElse
all
fromOption
fromValidation
Result
```

Operation groups:

| Group | Operations | Meaning |
| --- | --- | --- |
| Formation | `ok`, `err` | construct recoverable success/error data |
| Narrowing/elimination | `isOk`, `isErr`, `match` | inspect the branch |
| Composition | `map`, `mapError`, `andThen`, `orElse`, `flatten` | transform or sequence Result data |
| Fallback | `unwrapOr`, `unwrapOrElse` | leave Result with an explicit fallback |
| Collection | `all` | combine already-materialized Results, stopping at the first Err |
| Conversion | `fromOption`, `fromValidation` | introduce Result meaning at an explicit boundary |

`ResultValue<R>` extracts the Ok payload.
`ResultError<R>` extracts the Err payload.

`Result.all` traverses in input order and returns the first Err object itself.
Typed input arrays must be readonly; broad readonly Result arrays remain valid.

`Result.fromValidation` carries the entire non-empty issue collection as one
Err value.

### JavaScript control boundaries

Owner-qualified facade members and focused standalone exports:

```text
Result.attempt       / attempt
Result.attemptAsync  / attemptAsync
Result.orThrow       / orThrow
```

`attempt(read, mapThrown)` captures throws from the synchronous invocation as
Err through `mapThrown`. After a normal return it observes `then` once: a
callable `then` raises `TypeError("attempt() expects a synchronous thunk.")`,
while an exception from reading `then` raises a distinct `TypeError` whose
`cause` is that original exception. Neither contract error enters
`mapThrown`; the observation is only a boundary-time guarantee.

`attemptAsync(read, mapThrown)` captures invocation throws and native
Promise-like assimilation/rejection into `Promise<Result<...>>`; it does not
perform the synchronous `then` pre-check.

The capture boundary remains visible at each `attempt` / `attemptAsync`
invocation; Result does not expose reusable wrapper factories.

`orThrow(result, mapErrorToThrowable)` returns the Ok value or explicitly maps
Err back to a thrown JavaScript value.

Promise remains the async scheduling owner; these helpers do not introduce an
async Result runtime.
