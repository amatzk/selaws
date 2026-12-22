# Evidence law

Evidence answers:

```text
What stable fact is established about this scalar value?
```

Use Evidence when the application already has the right scalar value and must
record that a separate predicate has been established without replacing the
value's identity.

```ts
const nonEmptyKey: unique symbol = Symbol("NonEmpty");

const NonEmpty = Evidence.string(nonEmptyKey, (value) => value.length > 0);

const checked = NonEmpty(userId);
```

Evidence applies to immutable scalar carriers, so aliasing cannot mutate the
underlying value after the fact is established. This does not imply that a
value produced by a representation-changing operation carries the same fact.
For example, JavaScript Set elements and Map keys canonicalize `-0` to `+0`
even when a generic TypeScript type retains a phantom fact about signed zero.
Re-establish any affected fact at such a boundary.

## Declaration-owned evidence

Declaration ownership is the default.

```ts
const nonEmptyKey: unique symbol = Symbol("NonEmpty");

const NonEmpty = Evidence.string(nonEmptyKey, (value) => value.length > 0);
```

The fact token type names the fact; runtime symbol equality is not the law.

```text
same static symbol token type       => same local fact identity
different static symbol token types => different local fact identities
same Symbol description => no compatibility by itself
```

Evidence is introduced only after the fact is established, so a declaration states
who establishes it. A predicate establishes the fact by returning exactly `true`;
any other value, including a truthy one, does not. The declared operation accepts
any input and returns `undefined` when the fact is not established. A type-guard
predicate also narrows the carrier; an annotation on the declaration never does. The
guard is trusted as TypeScript trusts it: identities are erased, so one that claims
`value is UserId` also accepts an `OrderId` at runtime, although the result for that
argument is typed `undefined`. Let the predicate of a fact return a boolean or narrow
to a raw type.

When a predicate cannot express the check, for example because it is asynchronous
or reports a reason, the owner establishes the fact itself. The literal `true` in
the predicate's place says so, and yields a total operation on the carrier that
throws `TypeError` for any other value and is not assignable to one with a wider
carrier:

```ts
const signedKey: unique symbol = Symbol("Signed");
const establishSigned = Evidence.string(signedKey, true);

export const verify = async (token: string) =>
  (await hasValidSignature(token)) ? establishSigned(token) : undefined;
```

Keep that operation and its token private to the declaring module: either one is
the authority to introduce the fact without a check.

## Explicit shared evidence

Intentional structural fact compatibility is an explicit opt-in:

```ts
const NonEmpty = Evidence.shared.string(
  "example.fact/NonEmpty@1",
  (value) => value.length > 0,
);
```

Choosing the same shared contract asserts interoperability. Selaws does not
compare two independent predicates and cannot establish that their business
meaning is equivalent.

See [Declaration compatibility](./declaration-compatibility.md).

## Composition

The evidence of a value is a set of facts. Establishing one adds it to the set and
preserves the identity and the earlier facts, so order and repetition do not matter:

```text
Evidence<Evidence<T, A>, B>  =  Evidence<T, A | B>  =  Evidence<Evidence<T, B>, A>
```

A type that requires fewer facts accepts a value with more.

Identity and Evidence use distinct phantom categories. Reusing one local symbol
for both categories does not make identity imply evidence. Likewise, equal
shared contract text in different categories does not merge those categories.

`UserId & Evidence.Value<typeof NonEmpty>` names a local or shared fact on an
existing scalar type. The intersection keeps only the part of a union inside the
fact's carrier, and several facts accumulate in any order.

## Transformation

Evidence applies to the scalar value that was established.

```ts
const checked = NonEmpty(userId);

if (checked !== undefined) {
  const trimmed = checked.trim();

  const checkedTrimmed = NonEmpty(trimmed);
}
```

An operation such as `.trim()` produces another scalar value. Relevant
evidence is established again on that new value.

Evidence does not claim mutable freshness, authorization, external provenance,
or facts about aggregate objects. Those meanings remain with owners that can
establish them.

Local factories require a symbol token. Shared factories require a string
contract. Predicates must be callable at declaration time.
