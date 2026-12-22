# Selaws contributor contract

Selaws is one distribution package for eight independent semantic owners:
Identity, Evidence, Vocabulary, Protocol, Variant, Option, Validation, and
Result. Match and declaration compatibility are first-class shared laws, not
separate owners or subpaths.

Read `docs/SEMANTICS.md`, `docs/API.md`, and the affected law in `docs/laws/`
before changing a public contract.

## Ownership rules

- Keep each public operation at the owner whose meaning it introduces or
  transforms. Target-owned conversions stay explicit (`Result.fromOption`,
  `Result.fromValidation`, `Validation.fromOption`, `Validation.fromResult`).
- Let one owner use another only along the edges `docs/SEMANTICS.md` §2 lists.
  Adding an edge is a change of that law.
- Name every public type after its owner: the owner itself, a member of its
  namespace (`Option.Some`, `Variant.Family`), or `Scalar`.
- Identity, Evidence, and nominal Variant are symbol-owned by default; cross-package
  compatibility requires explicit `*.shared` opt-in. `Variant.structural` omits
  nominal identity without weakening nominal modes.
- Match stays owner-scoped (`Option.match`, `Result.match`, `Validation.match`,
  a Variant family's `match`) with no root `Match` export or `selaws/match` subpath.
- All inbound callbacks and outbound callables must be receiver-neutral
  (`this: void`); see `docs/SEMANTICS.md` §7.
- Keep `src/internal/*` private with zero public semantic authority and zero
  leakage into emitted consumer `.d.ts` files.
- Prefer semantic duplication over a shared helper that couples independent
  laws; enforce shared laws through common conformance tests.
- Do not add aliases merely to mimic another library or shorten a call by one
  token. A new subpath requires an independently closable semantic owner.

## Documentation single-owner rule

Every normative rule has one owner; other docs link rather than repeat:

| Document            | Single responsibility                                                            |
| ------------------- | -------------------------------------------------------------------------------- |
| `README.md`         | first-use orientation and `verify-package`-checked examples                      |
| `docs/GUIDE.md`     | practical design choices, tradeoffs, and owner composition                       |
| `docs/API.md`       | searchable public export index and diagnostic contract                           |
| `docs/SEMANTICS.md` | package-wide normative laws (ownership, callback, async, trust model)            |
| `docs/laws/*.md`    | owner-specific laws and shared laws (`match.md`, `declaration-compatibility.md`) |
| `AGENTS.md`         | contributor contract and verification commands                                   |

When editing docs, verify that every material guarantee remains owned in its
canonical document and every new claim is backed by code and tests.

## Verification

Standard check before committing:

```sh
pnpm check
```

Distribution and cross-compiler verification (TS 6.0.3 + TS 7,
`exactOptionalPropertyTypes` false/true, README blocks, `.d.ts` emit,
diagnostics, runtime):

```sh
mkdir -p .pack
pnpm pack --out .pack/selaws.tgz
node scripts/verify-package.mjs
```

For documentation edits, also run `git diff --check`. Keep `src/` free of
formatter, linter, or type-check suppression comments.
