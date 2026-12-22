# Selaws

Independent semantic primitives for TypeScript with explicit laws.

Selaws gives common domain meanings small, separate owners instead of placing
them behind one framework abstraction. Each owner has its own laws and focused
import path. The package adds no workflow runtime, async carrier, schema
decoder, or state store.

| Owner      | Question it answers                                | Typical code                                     |
| ---------- | -------------------------------------------------- | ------------------------------------------------ |
| Identity   | What scalar value is this?                         | `UserId("user_1")`                               |
| Evidence   | What stable fact is established about this scalar? | `NonEmpty(userId)`                               |
| Vocabulary | Which scalar belongs to this finite universe?      | `Status.has(input)`                              |
| Protocol   | Which labeled transition is admissible?            | `OrderProtocol.allows("pending", "pay", "paid")` |
| Variant    | Which closed labeled alternative is this?          | `Message.make.write("hello")`                    |
| Option     | Is a value present?                                | `Option.fromUndefined(value)`                    |
| Validation | Which independent checks have issues?              | `Validation.struct([["name", check], ...])`      |
| Result     | Did a recoverable computation succeed?             | `Result.ok(value)` / `Result.err(error)`         |

`Option.match`, `Result.match`, `Validation.match`, and the `match` of a Variant
family conform to one shared [Match law](./docs/laws/match.md) without introducing a
separate `Match` namespace or dispatcher.

## Install

Selaws is pre-1.0. During 0.x, APIs and semantics may change incompatibly.

```sh
npm install selaws
```

ESM, ES2022 output, zero runtime dependencies, verified against TypeScript 6.0.3
and TypeScript 7.1.2 with `exactOptionalPropertyTypes` both disabled and enabled.

## Identity

```ts
import { Identity } from "selaws/identity";

const userIdKey: unique symbol = Symbol("UserId");
const orderIdKey: unique symbol = Symbol("OrderId");

export const UserId = Identity.string(userIdKey);
export type UserId = Identity.Value<typeof UserId>;

export const OrderId = Identity.string(orderIdKey);
export type OrderId = Identity.Value<typeof OrderId>;

const loadUser = (id: UserId): void => {};

loadUser(UserId("user_1"));
// loadUser(OrderId("order_1")); // type error
// OrderId(UserId("user_1")); // type error: a value has one identity
```

Formation returns the original primitive. Without a predicate it accepts exactly
its carrier type; with one, `Identity.string(key, predicate)` accepts any input and
returns `undefined` on rejection. Use `Identity.shared.*` for intentional
cross-package contracts.

## Evidence

```ts
import { Evidence } from "selaws/evidence";
import type { UserId } from "./user-id.js";

const nonEmptyKey: unique symbol = Symbol("NonEmpty");

const NonEmpty = Evidence.string(nonEmptyKey, (value) => value.length > 0);

declare const id: UserId;

const checked = NonEmpty(id);

if (checked !== undefined) {
  const stillUserId: UserId = checked;

  type NonEmptyUserId = UserId & Evidence.Value<typeof NonEmpty>;
}
```

Evidence accumulates stable facts on the same immutable scalar while preserving
existing identity and earlier evidence.

## Vocabulary

```ts
import { Vocabulary } from "selaws/vocabulary";

const Status = Vocabulary.define(["open", "closed"]);
type Status = (typeof Status.values)[number];

Status.has("open"); // true
Status.values; // frozen readonly ["open", "closed"]
```

Binds exact finite scalar membership (`SameValueZero`) and frozen enumeration
to one declaration without adding nominal identity, payloads, or transitions.

## Protocol

```ts
import { Protocol } from "selaws/protocol";

const OrderProtocol = Protocol.define([
  ["pending", "pay", "paid"],
  ["pending", "cancel", "cancelled"],
  ["paid", "ship", "shipped"],
]);

const [next] = OrderProtocol.targets("pending", "pay");
// "paid": this state and label have exactly one target

OrderProtocol.allows("pending", "pay", "paid"); // true
OrderProtocol.allows("pending", "pay", "cancelled"); // false
OrderProtocol.states.has("archived"); // false: guards a stored state
```

Protocol owns admissible `[from, label, to]` triples (including
nondeterministic relations), the `states` and `labels` that occur in them as
Vocabularies, and `targets(from, label)`. Current state, dispatch, effects, and persistence stay
in your application.

## Variant

```ts
import { Variant } from "selaws/variant";

const messageKey: unique symbol = Symbol("Message");

const Message = Variant.define(messageKey, [
  ["quit", Variant.unit],
  ["write", Variant.payload<string>()],
  ["move", Variant.payload<Readonly<{ x: number; y: number }>>()],
]);

type Message = Variant.Value<typeof Message>;
type WriteMessage = Variant.Case<Message, "write">;

const message: Message = Message.make.write("hello");

const size = Message.match(message, {
  quit: () => 0,
  write: (text) => text.length,
  move: ({ x, y }) => x + y,
});
```

Values remain ordinary tagged objects (`{ tag: "quit" }`,
`{ tag: "write", value: "hello" }`). Use `Variant.shared` for explicit
cross-package contracts or `Variant.structural` for ordinary structural tagged
unions.

## Option, Validation, and Result

- **Option** (`selaws/option`): explicit presence vs. reasonless absence
  (`Option.some(undefined)` is distinct from `Option.none()`).
- **Validation** (`selaws/validation`): accumulates every issue in order across
  independently available checks (`Validation.all`, `Validation.struct`).
- **Result** (`selaws/result`): recoverable success/error with fail-fast
  composition and explicit capture of throwing code (`attempt`, `attemptAsync`).

```ts
import { Result } from "selaws/result";

const parsePort = (text: string): Result<number, "invalid-port"> => {
  const value = Number(text);

  return Number.isInteger(value) && value > 0 && value <= 65_535
    ? Result.ok(value)
    : Result.err("invalid-port");
};
```

Each carrier narrows by its discriminant (`if (parsed.ok)`,
`options.filter((option) => option.some)`).

Promise remains the async owner (`Promise<Result<T, E>>`,
`Promise<Option<T>>`, `Promise<Validation<T, E>>`).

## Imports

Use focused entry points when one owner dominates a module:
`selaws/identity`, `selaws/evidence`, `selaws/vocabulary`, `selaws/protocol`,
`selaws/variant`, `selaws/option`, `selaws/validation`, `selaws/result`.

Use root facades (`import { Option, Result, Validation, Variant } from "selaws"`)
when several owners meet at one application boundary.

## Documentation

- [Guide](./docs/GUIDE.md) — practical design choices and owner composition.
- [API](./docs/API.md) — public export index and compile-time diagnostic contract.
- [Semantics](./docs/SEMANTICS.md) — package-wide normative laws and trust model.
- [Laws](./docs/laws/) — owner laws and shared laws ([Match](./docs/laws/match.md), [Declaration compatibility](./docs/laws/declaration-compatibility.md)).
