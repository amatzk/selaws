# Selaws guide

Practical design choices, tradeoffs, and owner composition. For the export
index see [API.md](./API.md); for normative rules see
[SEMANTICS.md](./SEMANTICS.md) and [docs/laws/](./laws/).

## 1. Choose the owner from the question

Start from the semantic question rather than the runtime shape:

| Question                                           | Owner      | Do not use for                                                      |
| -------------------------------------------------- | ---------- | ------------------------------------------------------------------- |
| What scalar domain value is this?                  | Identity   | Object schemas or runtime validation frameworks                     |
| What stable fact holds on this scalar?             | Evidence   | Mutable freshness or facts on transformed values                    |
| Does a scalar belong to one finite set?            | Vocabulary | Nominal branding or state transitions                               |
| Which labeled transition is admissible?            | Protocol   | Current-state storage, dispatch, or concurrency                     |
| Which closed alternative + payload is this?        | Variant    | Presence (`Option`), issues (`Validation`), or fail-fast (`Result`) |
| Is a value present (without a reason for absence)? | Option     | Errors that need diagnostic context                                 |
| Which independent checks have issues?              | Validation | Dependent steps where step 2 needs step 1's output                  |
| Did a recoverable step succeed?                    | Result     | Async scheduling or implicit generator runtimes                     |

## 2. Match vs. ordinary narrowing

Use `Option.match`, `Result.match`, `Validation.match`, or
the `match` of a Variant family when one expression conceptually eliminates the whole
sum. Use ordinary `if (x.ok)` / `if (x.tag === "...")` narrowing when local
control flow already owns a single branch (such as early returns).

All Match handlers and Selaws callbacks are receiver-neutral (`this: void`), so
you can also pass Selaws outbound callables directly as callbacks without
binding:

```ts
const status = Option.filter(Option.fromUndefined(raw), Status.has);
```

## 3. Identity and Evidence together

Identity distinguishes two scalars with the same runtime representation
(`UserId` vs `OrderId`). Evidence records an independent stable fact on the
same scalar without replacing its identity:

```ts
import { Evidence } from "selaws/evidence";
import { Identity } from "selaws/identity";

const userIdKey: unique symbol = Symbol("UserId");
const nonEmptyKey: unique symbol = Symbol("NonEmpty");

const UserId = Identity.string(userIdKey);
type UserId = Identity.Value<typeof UserId>;

const NonEmpty = Evidence.string(nonEmptyKey, (value) => value.length > 0);

declare const id: UserId;
const checked = NonEmpty(id);
if (checked !== undefined) {
  const stillUserId: UserId = checked;
  const trimmed = NonEmpty(checked.trim()); // re-establish after producing a new scalar
  void stillUserId;
  void trimmed;
}
```

A scalar has one identity and any number of facts. When a meaning refines another
one (an `AdminId` that is still a `UserId`), record it as Evidence:
`UserId & Evidence.Value<typeof Admin>`.

Use a checked identity (`Identity.number(portKey, predicate)`) when formation
itself owns a local precondition.

## 4. Accumulate first (Validation), then fail fast (Result)

A common application boundary has two phases: validate independent inputs to
report every issue, then enter dependent work that stops at the first failure.

```ts
import { Result, Validation } from "selaws";

const input = Validation.struct([
  ["userId", validateUserId(raw.userId)],
  ["email", validateEmail(raw.email)],
]);

const ready = Result.fromValidation(input);
if (!ready.ok) {
  return ready;
}

const current = await loadUser(ready.value.userId);
if (!current.ok) {
  return current;
}

return saveUser(current.value, ready.value.email);
```

`Result.fromValidation` preserves the entire non-empty `issues` tuple as one
`Err` value. Conversely, `Validation.fromResult` wraps one `Err` into one
issue without flattening arrays.

## 5. Variant error vocabularies inside Result

Let Result own recoverable success/failure and Variant own the closed error
alternatives:

```ts
import { Result, Variant } from "selaws";

const loadUserErrorKey: unique symbol = Symbol("LoadUserError");

const LoadUserError = Variant.define(loadUserErrorKey, [
  ["notFound", Variant.payload<Readonly<{ id: UserId }>>()],
  ["forbidden", Variant.unit],
  ["storage", Variant.payload<Readonly<{ cause: unknown }>>()],
]);

type LoadUserError = Variant.Value<typeof LoadUserError>;
type NotFoundError = Variant.Case<LoadUserError, "notFound">;

const loadUser = async (id: UserId): Promise<Result<User, LoadUserError>> => {
  const row = await repository.find(id);
  return row === undefined
    ? Result.err(LoadUserError.make.notFound({ id }))
    : Result.ok(row);
};
```

For generic families, wrap `Variant.define(remoteKey, ...)` in a generic
function (`const Remote = <T>() => Variant.define(...)`). For recursive
families, route the self-reference through an object payload type.

## 6. Protocol and Variant without merging them

Variant owns event payloads; Protocol owns admissible transitions over scalar
state/label identifiers. Compose them by passing `event.tag` as the Protocol
label:

```ts
import { Protocol, Variant } from "selaws";

const orderEventKey: unique symbol = Symbol("OrderEvent");
const OrderEvent = Variant.define(orderEventKey, [
  ["pay", Variant.payload<Readonly<{ transactionId: string }>>()],
  ["cancel", Variant.unit],
]);

const OrderProtocol = Protocol.define([
  ["pending", "pay", "paid"],
  ["pending", "cancel", "cancelled"],
]);

const event = OrderEvent.make.pay({ transactionId: "tx_1" });
if (OrderProtocol.allows("pending", event.tag, "paid")) {
  // Application owns current-state freshness, side effects, and persistence.
}
```

A stored state is a plain string. Guard it with the declaration that owns it, and
read the next state from `targets`:

```ts
if (OrderProtocol.states.has(row.state)) {
  const targets = OrderProtocol.targets(row.state, "pay");
}
```

For one literal state and label, the type of `targets` says whether there is no
target, exactly one, or a choice.

## 7. Abrupt boundaries and native Promise

Keep throwing APIs at explicit `attempt` / `attemptAsync` call sites, and convert
`Err` back to a throw only where the caller owns an abrupt boundary
([Result law](./laws/result.md#recoverable-to-abrupt-boundary)):

```ts
import { attempt } from "selaws/result";

const parsed = attempt(
  () => JSON.parse(text) as unknown,
  (cause) => ({ kind: "invalid-json" as const, cause }),
);
```

Promise remains the async owner. Schedule independent async work with
`Promise.all`, then combine results with `Validation.struct` or `Result.all`:

```ts
const [name, email] = await Promise.all([
  validateNameAsync(raw.name),
  validateEmailAsync(raw.email),
]);

const form = Validation.struct([
  ["name", name],
  ["email", email],
]);
```

## 8. Declaration compatibility: local vs. shared vs. structural

- **Default (local `unique symbol`)**: `Identity.*`, `Evidence.*`, `Variant.define`.
  Distinct declarations stay incompatible even with identical descriptions.
- **Explicit cross-package (`*.shared`)**: `Identity.shared.*`,
  `Evidence.shared.*`, `Variant.shared`. Use qualified, versioned strings (e.g.
  `"example.domain/UserId@1"`) only when independent packages intentionally
  interoperate.
- **Structural tagged unions (`Variant.structural`)**: derives `tags`, `make`,
  and total `match` for ordinary structural tagged objects without adding a
  nominal brand.

## 9. Imports and application boundaries

Use focused subpaths (`selaws/result`, `selaws/variant`, etc.) when one owner
dominates a module, and root facades (`import { Option, Result } from "selaws"`)
at mixed-owner boundaries.

Application layers — not Selaws — remain responsible for decoding unknown wire
data, authorization, optimistic/transactional freshness, persistence, retries,
timeouts, and cancellation.
