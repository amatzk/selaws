# Match law

Match is Selaws' shared elimination law for sum-like semantic owners.

It applies to:

```text
Option      Some / None
Result      Ok / Err
Validation  Valid / Invalid
Variant     one declared family case
```

Match is not a separate semantic owner. The owning carrier still defines which
branches exist, what each branch means, and which payload belongs to each
branch.

There is no root `Match` value, type, dispatcher, or `selaws/match` entry
point. Public realization stays on the owner:

```text
Option.match
Result.match
Validation.match
match of a Variant family
```

## 1. Owner-defined branch universe

For one owner with branch universe `B` and payload assignment `P`, Match
eliminates one value from:

```text
sum over b in B of P(b)
```

through owner-defined branches.

Match does not reinterpret Option as Result, Result as Validation, or one
Variant family as another. Runtime structural similarity does not identify the
semantic owner.

## 2. Typed totality

A typed Match call provides a handler for every branch in the owning semantic
universe.

The obligation comes from the owner rather than the current narrowing of the
input value.

```text
Option      Some and None
Result      Ok and Err
Validation  Valid and Invalid
Variant     every declared family case
```

A narrowed Some, Ok, Valid, or Variant case does not reduce this obligation.
The handler object is one object type, not a union of alternatives. Variant's
handler key set must equal its declared case set. Implicit Object members such as
`toString` do not count as explicit keys. The types alone establish that every handler
exists, so Match does not check it again at runtime.

## 3. One selected handler

The owning carrier determines exactly one selected branch. Match reads the property
named by that branch once, as ordinary JavaScript reads a property, and calls it once.

Consequences:

- a handler can be the property of an object literal, a method of a class instance, or
  the value of a getter; as every callback, a method has no receiver, so it cannot use
  `this`;
- other properties are not read, enumerated, or invoked;
- a handler missing at runtime, which only an assertion, `any`, or JavaScript can
  cause, is JavaScript's own `TypeError` for calling a value that is not a function.

## 4. `__proto__` is ordinary key identity

The string `"__proto__"` is not reserved by Match or Variant. Every way to write that
key in an object literal provides its handler.

## 5. Payload correlation and arity

The selected handler receives exactly the payload owned by the selected branch.
Nullary branches receive zero arguments.

```text
Option Some        -> present value
Option None        -> zero arguments

Result Ok          -> success value
Result Err         -> error value

Validation Valid   -> valid value
Validation Invalid -> complete non-empty issue collection

Variant unit case  -> zero arguments
Variant payload    -> stored case payload
```

Match does not flatten, convert, accumulate, or reinterpret branch payloads.

## 6. Receiver neutrality

Match conforms to the package-wide callback receiver-neutrality law in
[SEMANTICS.md §7](../SEMANTICS.md#7-completion-and-callback-law): the handler
carrier is never supplied as `this`, while explicitly bound functions retain
their native JavaScript binding.

## 7. Completion transparency

After successful selected-handler resolution, the selected handler's completion
is the Match completion.

```text
ordinary return -> ordinary Match return
throw           -> throw remains abrupt
Promise return  -> native Promise value remains native
```

Match does not capture exceptions, await Promises, introduce asynchronous
carriers, or normalize handler return values.

The static Match result is the union of the handler return types under the
package-wide callback typing rule in
[SEMANTICS.md §7](../SEMANTICS.md#7-completion-and-callback-law).

## 8. Runtime boundary

Match trusts the type of the value it eliminates, as every other operation on a carrier
does: it reads the discriminant and the selected payload as ordinary properties.

A Variant family additionally rejects a tag that it does not declare. Its case set grows
with the application, so a stored or received value can carry a tag from another version,
and that tag could name an inherited Object member of the handler object.

## 9. Implementation

Each owner implements its own Match, because the shared law leaves no runtime step to
share. Common conformance tests enforce it.

A future Match-capable owner must define its branch universe and payload
correlation and conform to this law.
