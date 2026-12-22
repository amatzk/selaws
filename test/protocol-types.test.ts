import { Protocol as RootProtocol } from "../src/index.js";
import { define, Protocol } from "../src/protocol.js";

import type {
  Equal,
  Assert as Expect,
  Extends,
  IsNever,
  Untyped,
} from "./_type-assert.js";

type States<T extends readonly Protocol.Transition[]> =
  Protocol<T>["states"]["values"][number];
type Labels<T extends readonly Protocol.Transition[]> =
  Protocol<T>["labels"]["values"][number];
type Next<
  T extends readonly Protocol.Transition[],
  From extends T[number][0 | 2],
  Via extends T[number][1],
> = Protocol.Targets<Protocol<T>, From, Via>[number];

const orderTransitions = [
  ["pending", "pay", "paid"],
  ["pending", "cancel", "cancelled"],
  ["paid", "ship", "shipped"],
] as const;

const OrderProtocol = define(orderTransitions);
const RootOrderProtocol = RootProtocol.define(orderTransitions);
const FacadeOrderProtocol = Protocol.define(orderTransitions);

type OrderState = States<typeof orderTransitions>;
type OrderLabel = Labels<typeof orderTransitions>;
type PendingPayNext = Next<typeof orderTransitions, "pending", "pay">;
type PendingCancelNext = Next<typeof orderTransitions, "pending", "cancel">;
type PendingDynamicNext = Next<typeof orderTransitions, "pending", OrderLabel>;

type _states = Expect<Equal<OrderState, "pending" | "paid" | "cancelled" | "shipped">>;
type _labels = Expect<Equal<OrderLabel, "pay" | "cancel" | "ship">>;
type _pendingPayNext = Expect<Equal<PendingPayNext, "paid">>;
type _pendingCancelNext = Expect<Equal<PendingCancelNext, "cancelled">>;
type _pendingDynamicNext = Expect<Equal<PendingDynamicNext, "paid" | "cancelled">>;

const broadSourceTransitions: readonly [readonly [string, "pay", "paid"]] = [
  ["pending", "pay", "paid"],
];
// @ts-expect-error a broad source does not define one exact relation
define(broadSourceTransitions);

const broadLabelTransitions: readonly [readonly ["pending", string, "paid"]] = [
  ["pending", "pay", "paid"],
];
// @ts-expect-error a broad label does not define one exact relation
define(broadLabelTransitions);

const broadTargetTransitions: readonly [readonly ["pending", "pay", string]] = [
  ["pending", "pay", "paid"],
];
// @ts-expect-error a broad target does not define one exact relation
define(broadTargetTransitions);

declare const broadLengthTransitions: readonly (readonly ["pending", "pay", "paid"])[];
// @ts-expect-error a broad-length relation is not one exact finite relation
define(broadLengthTransitions);

declare const unionRelation:
  | readonly [readonly ["a", "go", "b"]]
  | readonly [readonly ["c", "go", "d"]];
// @ts-expect-error a union of relation declarations is not one concrete relation
define(unionRelation);

declare const broadState: string;
// @ts-expect-error a broad scalar member is not one concrete state identity
define([[broadState, "go", "done"]] as const);

declare const broadNumber: number;
// @ts-expect-error a broad numeric member is not one concrete scalar identity
define([[broadNumber, "go", 1]] as const);

declare const broadBoolean: boolean;
// @ts-expect-error broad boolean is two possible runtime scalar identities
define([["a", broadBoolean, "b"]] as const);

declare const broadBigint: bigint;
// @ts-expect-error broad bigint is not one concrete scalar identity
define([[1n, "go", broadBigint]] as const);

declare const broadProtocolSymbol: symbol;
// @ts-expect-error broad symbol is not one concrete symbol identity
define([[broadProtocolSymbol, "go", "done"]] as const);

declare const patternState: `state:${string}`;
// @ts-expect-error a patterned string space is not one concrete state identity
define([[patternState, "go", "done"]] as const);

declare const scalarBrand: unique symbol;
type BrandedState = string & { readonly [scalarBrand]: true };
declare const brandedState: BrandedState;
// @ts-expect-error a branded broad string still denotes multiple runtime scalars
define([[brandedState, "go", "done"]] as const);

const nondeterministicTransitions = [
  ["open", "advance", "left"],
  ["open", "advance", "right"],
] as const;

type _nondeterministicNext = Expect<
  Equal<Next<typeof nondeterministicTransitions, "open", "advance">, "left" | "right">
>;

const occurrenceTransitions = [
  ["open", "complete", "completed"],
  ["open", "cancel", "cancelled"],
] as const;

type _occurrenceCompleteNext = Expect<
  Equal<Next<typeof occurrenceTransitions, "open", "complete">, "completed">
>;

const shiftWriteTransitions = [
  ["draft", "write_succeeded", "written"],
  ["draft", "write_failed", "write_failed"],
  ["write_failed", "write_succeeded", "written"],
  ["written", "manual_edit", "draft"],
  ["synced", "manual_edit", "draft"],
  ["draft", "sync", "synced"],
] as const;

type _shiftManualEditNext = Expect<
  Equal<Next<typeof shiftWriteTransitions, "written", "manual_edit">, "draft">
>;
type _shiftWriteFailureNext = Expect<
  Equal<Next<typeof shiftWriteTransitions, "draft", "write_failed">, "write_failed">
>;

const protocolType: Protocol<typeof orderTransitions> = OrderProtocol;
const rootProtocolType: RootProtocol<typeof orderTransitions> = RootOrderProtocol;
const facadeProtocolType: Protocol<typeof orderTransitions> = FacadeOrderProtocol;
const labelType: OrderLabel = "pay";
const transitionType: Protocol.Transition<"pending", "pay", "paid"> = [
  "pending",
  "pay",
  "paid",
];

declare let dynamicLabel: OrderLabel;
declare let dynamicTarget: OrderState;

const pendingPayMembership: boolean = OrderProtocol.allows(
  "pending",
  "pay",
  dynamicTarget,
);
const dynamicMembership: boolean = OrderProtocol.allows(
  "pending",
  dynamicLabel,
  dynamicTarget,
);

const cyclicTransitions = [
  ["a", "go", "b"],
  ["b", "go", "a"],
] as const;
const CyclicProtocol = define(cyclicTransitions);
const numericTransitions = [[1, 2, 3]] as const;
const NumericProtocol = define(numericTransitions);
const numericMembership: boolean = NumericProtocol.allows(1, 2, 3);

const bigintTransitions = [[1n, 2n, 3n]] as const;
const BigintProtocol = define(bigintTransitions);
const bigintMembership: boolean = BigintProtocol.allows(1n, 2n, 3n);

const booleanTransitions = [[false, true, false]] as const;
const BooleanProtocol = define(booleanTransitions);
const booleanMembership: boolean = BooleanProtocol.allows(false, true, false);

const sourceSymbol: unique symbol = Symbol("source");
const labelSymbol: unique symbol = Symbol("label");
const targetSymbol: unique symbol = Symbol("target");
// @ts-expect-error unique symbol types do not guarantee runtime singleton identities
define([[sourceSymbol, labelSymbol, targetSymbol]]);
const registeredA: unique symbol = Symbol.for("same");
const registeredB: unique symbol = Symbol.for("same");
// @ts-expect-error distinct symbol types can denote the same runtime identifier
define([[registeredA, "go", registeredB]]);

declare let cyclicSource: "a" | "b";
declare let cyclicTarget: "a" | "b";

if (!CyclicProtocol.allows(cyclicSource, "go", cyclicTarget)) {
  type _FalseBranchRemainsPossible = Expect<Equal<typeof cyclicTarget, "a" | "b">>;
  const stillPossible: _FalseBranchRemainsPossible = true;
  void stillPossible;
}

// @ts-expect-error "shipped" is not an admissible target for pending + pay
const impossiblePendingPayTarget: PendingPayNext = "shipped";

// @ts-expect-error unknown state identifiers are not part of this relation
OrderProtocol.allows("missing", "pay", "paid");

// @ts-expect-error unknown transition labels are not part of this relation
OrderProtocol.allows("pending", "refund", "paid");

// @ts-expect-error aggregate objects are not scalar protocol states
define([[{ state: "pending" }, "pay", "paid"]] as const);

// @ts-expect-error aggregate objects are not scalar protocol labels
define([["pending", { operation: "pay" }, "paid"]] as const);

const mutableTransition: ["pending", "pay", "paid"] = ["pending", "pay", "paid"];
const readonlyOuterWithMutableTransition: readonly [typeof mutableTransition] = [
  mutableTransition,
];
// @ts-expect-error mutable triples can be widened and mutated through array covariance
define(readonlyOuterWithMutableTransition);

const readonlyTransition = ["pending", "pay", "paid"] as const;
const mutableOuter: [typeof readonlyTransition] = [readonlyTransition];
// @ts-expect-error a mutable outer relation can replace an exact triple through covariance
define(mutableOuter);

declare const mixedOuter:
  | [typeof readonlyTransition]
  | readonly [typeof readonlyTransition];
// @ts-expect-error every possible outer relation carrier must be readonly
define(mixedOuter);

declare const mixedInner: readonly [
  ["pending", "pay", "paid"] | typeof readonlyTransition,
];
// @ts-expect-error every possible transition triple must be readonly
define(mixedInner);

// @ts-expect-error generic Protocol helpers stay on the focused owner surface
import type { Next as RootNext } from "../src/index.js";

type _rootNextUnavailable = RootNext;

type _protocolIsStructural = Expect<
  Extends<typeof OrderProtocol, Protocol<typeof orderTransitions>>
>;

void protocolType;
void rootProtocolType;
void facadeProtocolType;
void labelType;
void transitionType;
void pendingPayMembership;
void dynamicMembership;
void numericMembership;
void bigintMembership;
void booleanMembership;
void impossiblePendingPayTarget;

type _projectedStates = Expect<
  Equal<(typeof OrderProtocol.states.values)[number], OrderState>
>;
type _projectedLabels = Expect<
  Equal<(typeof OrderProtocol.labels.values)[number], OrderLabel>
>;
const targets = OrderProtocol.targets("pending", "pay");
type _targets = Expect<Equal<typeof targets, readonly ["paid"]>>;
const onlyTarget: "paid" = targets[0];
void onlyTarget;
const branching = define([
  ["draft", "review", "accepted"],
  ["draft", "review", "rejected"],
]);
const branches = branching.targets("draft", "review");
type _branches = Expect<
  Equal<
    typeof branches,
    readonly ["accepted" | "rejected", ...("accepted" | "rejected")[]]
  >
>;
declare const storedState: string;
if (OrderProtocol.states.has(storedState)) {
  const state: OrderState = storedState;
  const next: readonly OrderState[] = OrderProtocol.targets(state, "pay");
  void next;
}
declare const storedLabel: unknown;
if (OrderProtocol.labels.has(storedLabel)) {
  const label: OrderLabel = storedLabel;
  void label;
}
const dynamicTargets = OrderProtocol.targets("pending", dynamicLabel);
type _dynamicTargets = Expect<
  Equal<typeof dynamicTargets, readonly ("paid" | "cancelled")[]>
>;
declare const anyState: Untyped;
const untypedTargets = OrderProtocol.targets(anyState, "pay");
type _untypedTargets = Expect<Equal<typeof untypedTargets, readonly "paid"[]>>;
const noTargets = OrderProtocol.targets("shipped", "pay");
type _noTargets = Expect<Equal<typeof noTargets, readonly []>>;
const emptyProtocol = define([]);
type _emptyStates = Expect<Equal<typeof emptyProtocol.states.values, readonly []>>;
// @ts-expect-error unknown source
OrderProtocol.targets("missing", "pay");
// @ts-expect-error projections cannot be mutated
OrderProtocol.states.values.push("pending");

declare const booleanBrand: unique symbol;
declare const brandedTrue: true & { readonly [booleanBrand]: true };
declare const brandedFalse: false & { readonly [booleanBrand]: true };
// @ts-expect-error a phantom boolean key is not a runtime-distinct state
define([[brandedTrue, "go", false]]);
// @ts-expect-error a phantom boolean target cannot establish evidence
define([[true, "go", brandedFalse]]);
// @ts-expect-error a phantom boolean label is not a distinct runtime label
define([["a", brandedTrue, "b"]]);
declare const brandedBigint: 1n & { readonly [booleanBrand]: true };
// @ts-expect-error a phantom bigint key is not a runtime-distinct state
define([[brandedBigint, "go", 2n]]);

declare enum FirstStringEnum {
  A = "a",
}
declare enum SecondStringEnum {
  A = "a",
}
declare enum FirstNumberEnum {
  A = 1,
}
declare enum SecondNumberEnum {
  A = 1,
}
// @ts-expect-error distinct enum types can denote the same runtime state
define([
  [FirstStringEnum.A, "go", "x"],
  [SecondStringEnum.A, "go", "y"],
]);
// @ts-expect-error numeric enum members also have nominal TypeScript identity
define([
  [FirstNumberEnum.A, "go", "x"],
  [SecondNumberEnum.A, "go", "y"],
]);
// Raw numerical literal identities remain available, including scientific notation.
define([
  [1e-7, "go", 1e21],
  [-3.14, "go", 0],
]);

// never collapses cleanly rather than leaking unknown through ClosedTransitions
type _NeverProtocolStates = Expect<IsNever<States<never>>>;
type _NeverProtocolLabels = Expect<IsNever<Labels<never>>>;

// Enum members denote their literal runtime identity in projections.
declare enum EnumState {
  Pending = "pending",
}
const enumRelation = Protocol.define([["pending", "pay", "paid"]]);
const enumTargets = enumRelation.targets(EnumState.Pending, "pay");
type _EnumTargets = Expect<Equal<typeof enumTargets, readonly ["paid"]>>;

// A repeated triple is a declaration error, also under SameValueZero.
// @ts-expect-error duplicate triple
define([
  ["a", "go", "b"],
  ["b", "go", "a"],
  ["a", "go", "b"],
]);
// @ts-expect-error 0 and -0 are one state
define([
  [0, "go", "b"],
  [-0, "go", "b"],
]);
define([
  ["a|sb", "c", "d"],
  ["a", "b|sc", "d"],
]);

// The relation projects without a separately hoisted declaration tuple.
const Inline = Protocol.define([["open", "close", "closed"]]);
type _InlineTargets = Expect<
  Equal<Protocol.Targets<typeof Inline, "open", "close">, readonly ["closed"]>
>;
// @ts-expect-error unknown source
type _InlineUnknown = Protocol.Targets<typeof Inline, "missing", "close">;

const decoratedRelation = Object.assign([["open", "close", "closed"]] as const, {
  meta: 1,
});
// @ts-expect-error extra properties hide the exact transition positions
Protocol.define(decoratedRelation);

// A union of relations selects one of them, so the number of targets is unknown.
declare const eitherRelation:
  | Protocol<readonly [readonly ["a", "go", "b"], readonly ["b", "stay", "b"]]>
  | Protocol<readonly [readonly ["a", "stay", "b"], readonly ["b", "go", "b"]]>;
type _EitherTargets = Expect<
  Equal<Protocol.Targets<typeof eitherRelation, "a", "go">, readonly "b"[]>
>;

// A detached targets keeps its relation, even beside one over the same states.
declare const stays: Protocol<
  readonly [readonly ["a", "go", "a"], readonly ["b", "go", "b"]]
>;
declare const swaps: Protocol<
  readonly [readonly ["a", "go", "b"], readonly ["b", "go", "a"]]
>;
// @ts-expect-error the relations differ
export const swapped: typeof stays.targets = swaps.targets;
declare const swapping: boolean;
const eitherTarget = (swapping ? swaps.targets : stays.targets)("a", "go");
type _EitherTarget = Expect<
  Equal<typeof eitherTarget, readonly ["a"] | readonly ["b"]>
>;

// A relation type is exact: a wider one would state the wrong targets.
type SwapState = "a" | "b";
type WideRelation = Protocol<
  readonly Protocol.Transition<SwapState, "go", SwapState>[]
>;
// @ts-expect-error an open relation type accepts no declaration
export const widened: WideRelation = swaps;
type LooseTargets = Protocol<
  readonly [readonly ["a", "go", SwapState], readonly ["b", "go", SwapState]]
>;
// @ts-expect-error the transitions differ
export const loosened: LooseTargets = swaps;
// @ts-expect-error a detached targets keeps the relation exact
export const widenedTargets: WideRelation["targets"] = swaps.targets;

// Code over several relations is generic, or names the operations it calls.
const countStates = <const T extends readonly Protocol.Transition[]>(
  relation: Protocol<T>,
): number => relation.states.values.length;
countStates(swaps);
type SwapPort = {
  readonly allows: (from: SwapState, label: "go", to: SwapState) => boolean;
  readonly targets: (from: SwapState, label: "go") => readonly SwapState[];
};
export const ports: readonly SwapPort[] = [swaps, stays];
