# Identity law

Identity answers:

```text
What scalar domain value is this?
```

Use Identity when two values can have the same JavaScript scalar
representation but belong to different application domains.

```ts
const userIdKey: unique symbol = Symbol("UserId");
const orderIdKey: unique symbol = Symbol("OrderId");

const UserId = Identity.string(userIdKey);
const OrderId = Identity.string(orderIdKey);

type UserId = Identity.Value<typeof UserId>;
type OrderId = Identity.Value<typeof OrderId>;
```

A `UserId` and an `OrderId` may both be strings at runtime while remaining
distinct typed meanings.

## Carrier

Identity applies to immutable scalar carriers:

```text
string | number | bigint | boolean | symbol
```

Formation preserves the original runtime primitive. Identity does not wrap the
value in an object.

## Declaration-owned identity

Declaration ownership is the default.

```ts
const userIdKey: unique symbol = Symbol("UserId");

const UserId = Identity.string(userIdKey);

type UserId = Identity.Value<typeof UserId>;
```

The symbol token type names the identity. One identity requires one
narrow static declaration token; runtime symbol equality is not the law.

```text
same static symbol token type       => same local identity
different static symbol token types => different local identities
same Symbol description => no compatibility by itself
```

This remains true across duplicate compatible Selaws installations when the
application shares the same symbol token with both copies.

## Open and checked formation

The presence of a predicate, fixed at declaration, decides one property:

```text
no predicate => total:   accepts its carrier type; any other value throws TypeError
predicate    => partial: accepts any input; a rejected input is undefined
```

`undefined` is never a carrier, so it cannot be confused with a formed value. A
total formation throws because only a value whose static type is wrong can reach it
with another carrier, for example through `any`, an assertion, or an unchecked index
access; that is a broken type claim, not a rejected domain value. An
explicitly passed `undefined` is a broken predicate, not an absent one.

Both keep the input's own type: a literal, a union member of the carrier, or
established evidence survives, and `any` or `unknown` yields the declared carrier. A
checked formation is never assignable where a total one is required, and neither is a
total formation of a narrower carrier.

For a custom formation API, keep the open formation private to its module:

```ts
const formUserId = Identity.string(userIdKey);

export const parseUserId = (raw: string): UserId => formUserId(raw.trim());
```

The token is the authority to introduce the identity: whoever holds it can declare
another formation, with another predicate or none, for the same type. Keep it
unexported unless that is intended. One token declared for two carriers yields two
incompatible types, because the carriers themselves are disjoint.

## Explicit shared identity

Intentional structural compatibility across independently compiled producers is
a separate opt-in:

```ts
const UserId = Identity.shared.string("example.domain/UserId@1");
```

Using the same shared contract is an explicit interoperability assertion. The
contract is not a display label. Selaws cannot prove that unrelated producers
which choose the same string mean the same domain concept.

Prefer qualified, revisioned contracts when independent packages intentionally
share a type meaning.

See [Declaration compatibility](./declaration-compatibility.md).

## Checked local formation

A predicate can own a local scalar formation condition:

```ts
const portKey: unique symbol = Symbol("Port");

const Port = Identity.number(
  portKey,
  (value) => Number.isInteger(value) && value >= 0 && value <= 65_535,
);
type Port = Identity.Value<typeof Port>;

const port = Port(input);
// Port | undefined
```

A predicate accepts by returning exactly `true`; any other value, including a
truthy one such as a Promise, rejects. A type-guard predicate also narrows the
carrier: `Identity.string(key, Status.has)` forms only the members of `Status`. Only the
predicate narrows it; an annotation on the declaration never does. A guard for another
identity does not narrow it either, because the values it accepts are formed as this
one.

Accepted scalar input returns the identity-bearing value. Rejected or wrong-carrier
input returns `undefined`.

The predicate establishes only this owner's scalar formation condition. Identity
does not become an object-schema decoder, normalizer, authorization system, or
external data validator.

Local factories require a symbol token. Shared factories require a string
contract. When a predicate is supplied, it must be callable at declaration
time.

## Composition

Identities partition the values of a carrier: a value has at most one.

```text
Identity<T, A> & Identity<T, B>  =  never                  for distinct A and B
Identity<T, A | B>               =  a value that has A or has B
```

Forming a second identity is therefore a type error, whether the formation is open,
checked, or passed point-free. Comparing two different identities is one as well. To
deliberately form another identity from the same scalar, pass the value as its
carrier type:

```ts
const raw: string = userId;
const orderId = OrderId(raw);
```

An unresolved type parameter might already have another identity, so a formation
rejects it. Generic code passes the carrier type there too.

Identity and Evidence are independent. A value's identity does not imply that a
fact has been established about it. A meaning that refines an identity, such as an
administrator among users, is a fact about the same value: record it as
[Evidence](./evidence.md).
