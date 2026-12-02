import type { IsAny, SelawsTypeError } from "./internal/diagnostic.js";
import {
  type IsMutableArray,
  type IsUnion,
  isScalar,
  type Scalar,
  type SingleScalar,
} from "./internal/scalar.js";

/** Scalar identifiers used as Protocol states. */
export type State = Scalar;

/** Scalar identifiers used to distinguish transitions. */
export type Label = Scalar;

/** One admissible labeled transition. */
export type Transition<
  From extends State = State,
  Via extends Label = Label,
  To extends State = State,
> = readonly [from: From, label: Via, to: To];

type InvalidTransitionEntry<Transitions extends readonly Transition[]> = {
  [Index in keyof Transitions]: Transitions[Index] extends readonly [
    infer From extends State,
    infer Via extends Label,
    infer To extends State,
  ]
    ? [SingleScalar<From>] extends [never]
      ? Index
      : [SingleScalar<Via>] extends [never]
        ? Index
        : [SingleScalar<To>] extends [never]
          ? Index
          : never
    : Index;
}[number];

// unknown admits the declaration; never rejects any; SelawsTypeError names the defect.
type ClosedTransitions<Transitions extends readonly Transition[]> =
  IsAny<Transitions> extends true
    ? never
    : true extends IsUnion<Transitions>
      ? SelawsTypeError<"Protocol.define() requires a single exact transition tuple, not a union of relations.">
      : true extends IsMutableArray<Transitions>
        ? SelawsTypeError<"Protocol.define() requires a readonly outer tuple (pass a tuple literal or use 'as const').">
        : true extends IsMutableArray<Transitions[number]>
          ? SelawsTypeError<"Protocol.define() requires readonly [from, label, to] triples (use 'as const').">
          : number extends Transitions["length"]
            ? SelawsTypeError<"Protocol.define() requires a finite tuple of [from, label, to] triples, not an open-length array.">
            : [InvalidTransitionEntry<Transitions>] extends [never]
              ? unknown
              : SelawsTypeError<"Protocol.define() transitions must be [from, label, to] triples of single raw literal strings, numbers, bigints, or booleans (no broad types, unions, symbols, enums, or branded scalars).">;

type ExactTransitions<Transitions extends readonly Transition[]> =
  unknown extends ClosedTransitions<Transitions> ? Transitions : never;

type TransitionUnion<Transitions extends readonly Transition[]> =
  ExactTransitions<Transitions>[number];

type SourceOf<One> = One extends readonly [infer From extends State, Label, State]
  ? From
  : never;

type LabelOf<One> = One extends readonly [State, infer Via extends Label, State]
  ? Via
  : never;

type TargetOf<One> = One extends readonly [State, Label, infer To extends State]
  ? To
  : never;

/** All state identifiers that occur in one exact finite relation. */
export type States<Transitions extends readonly Transition[]> =
  | SourceOf<TransitionUnion<Transitions>>
  | TargetOf<TransitionUnion<Transitions>>;

/** All transition labels that occur in one exact finite relation. */
export type Labels<Transitions extends readonly Transition[]> = LabelOf<
  TransitionUnion<Transitions>
>;

type NextFrom<One, From extends State, Via extends Label> = One extends readonly [
  infer Source extends State,
  infer EdgeLabel extends Label,
  infer To extends State,
]
  ? [Source & From] extends [never]
    ? never
    : [EdgeLabel & Via] extends [never]
      ? never
      : To
  : never;

/** The statically admissible targets in one exact finite relation. */
export type Next<
  Transitions extends readonly Transition[],
  From extends States<Transitions>,
  Via extends Labels<Transitions>,
> = NextFrom<TransitionUnion<Transitions>, From, Via>;

type Projection<T> = [T] extends [never] ? readonly [] : readonly [T, ...T[]];

/** Named declaration surface of an exact finite relation. */
export interface ProtocolRelation<Transitions extends readonly Transition[]> {
  /** Frozen, deduplicated state identifiers occurring in the relation. */
  readonly states: Projection<States<Transitions>>;
  /** Frozen, deduplicated transition labels occurring in the relation. */
  readonly labels: Projection<Labels<Transitions>>;
  /** Returns a frozen array of admissible targets for `(from, label)` (possibly empty). */
  readonly targets: <From extends States<Transitions>, Via extends Labels<Transitions>>(
    from: From,
    label: Via,
  ) => readonly Next<Transitions, From, Via>[];
  /** Tests whether `(from, label, to)` is declared in this relation (SameValueZero). */
  readonly allows: <
    From extends States<Transitions>,
    Via extends Labels<Transitions>,
    To extends States<Transitions>,
  >(
    from: From,
    label: Via,
    to: To,
  ) => boolean;
}

/** Runtime membership and projections of one exact immutable labeled transition relation. */
export type Protocol<Transitions extends readonly Transition[]> =
  unknown extends ClosedTransitions<Transitions>
    ? ProtocolRelation<Transitions>
    : never;

/**
 * Defines one exact immutable admissible labeled transition relation from a
 * finite readonly tuple of readonly `[from, label, to]` raw literal triples.
 *
 * Owns transition admissibility (`allows`, `targets`, `states`, `labels`) only;
 * current state, effects, persistence, and concurrency control stay with the application.
 *
 * @example
 * ```ts
 * const transitions = [
 *   ["pending", "pay", "paid"],
 *   ["pending", "cancel", "cancelled"],
 * ] as const;
 * const OrderProtocol = Protocol.define(transitions);
 * OrderProtocol.allows("pending", "pay", "paid"); // true
 * ```
 */
export const define = <const Transitions extends readonly Transition[]>(
  transitions: Transitions & ClosedTransitions<Transitions>,
): Protocol<Transitions> => {
  if (!Array.isArray(transitions)) {
    throw new TypeError("Protocol declarations must be arrays.");
  }

  const relation = new Map<State, Map<Label, Set<State>>>();
  const states = new Set<State>();
  const allLabels = new Set<Label>();
  const length = transitions.length;

  for (let index = 0; index < length; index += 1) {
    if (!Object.hasOwn(transitions, index)) {
      throw new TypeError("Protocol declarations must contain own transition entries.");
    }

    const transition = transitions[index] as unknown;

    if (
      !Array.isArray(transition) ||
      transition.length !== 3 ||
      !Object.hasOwn(transition, 0) ||
      !Object.hasOwn(transition, 1) ||
      !Object.hasOwn(transition, 2)
    ) {
      throw new TypeError(
        "Protocol transitions must be own [from, label, to] triples.",
      );
    }

    const from = transition[0];
    const label = transition[1];
    const to = transition[2];

    if (!isScalar(from) || !isScalar(label) || !isScalar(to)) {
      throw new TypeError("Protocol states and labels must be scalar identifiers.");
    }

    let labels = relation.get(from);

    if (labels === undefined) {
      labels = new Map<Label, Set<State>>();
      relation.set(from, labels);
    }

    let targets = labels.get(label);

    if (targets === undefined) {
      targets = new Set<State>();
      labels.set(label, targets);
    }

    targets.add(to);
    states.add(from);
    states.add(to);
    allLabels.add(label);
  }

  return Object.freeze({
    states: Object.freeze([...states]),
    labels: Object.freeze([...allLabels]),
    targets(from: State, label: Label): readonly State[] {
      return Object.freeze([...(relation.get(from)?.get(label) ?? [])]);
    },
    allows<
      From extends States<Transitions>,
      Via extends Labels<Transitions>,
      To extends States<Transitions>,
    >(from: From, label: Via, to: To): boolean {
      return relation.get(from)?.get(label)?.has(to) ?? false;
    },
  }) as Protocol<Transitions>;
};

type ProtocolFacade = Readonly<{
  define: typeof define;
}>;

/** Exact finite admissible labeled transition relations. */
export const Protocol: ProtocolFacade = Object.freeze({
  define,
});
