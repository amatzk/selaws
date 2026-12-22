import type { IsAny, SelawsTypeError } from "./internal/diagnostic.js";
import type {
  IsMutableArray,
  IsUnion,
  RawScalar,
  ScalarKey,
  SingleScalar,
} from "./internal/scalar.js";
import { Vocabulary } from "./vocabulary.js";

type InvalidTransitionEntry<Transitions extends readonly Protocol.Transition[]> = {
  [Index in keyof Transitions]: Transitions[Index] extends readonly [
    infer From extends RawScalar,
    infer Via extends RawScalar,
    infer To extends RawScalar,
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

type TransitionKey<One> = One extends readonly [infer From, infer Via, infer To]
  ? `${ScalarKey<From>}|${ScalarKey<Via>}|${ScalarKey<To>}`
  : never;

type TransitionPositions<Transitions extends readonly Protocol.Transition[]> = {
  [Index in keyof Transitions as Index extends `${number}`
    ? TransitionKey<Transitions[Index]>
    : never]: Index;
};

// Keys may collide when a string contains the separator, so a shared key only
// selects the positions whose triples are then compared exactly.
type DuplicateTransition<
  Transitions extends readonly Protocol.Transition[],
  Positions extends Readonly<
    Record<string, unknown>
  > = TransitionPositions<Transitions>,
> = {
  [Index in keyof Transitions]: Index extends `${number}`
    ? [Positions[TransitionKey<Transitions[Index]>]] extends [Index]
      ? never
      : Transitions[Index] extends Transitions[Exclude<
            Positions[TransitionKey<Transitions[Index]>],
            Index
          > &
            keyof Transitions]
        ? Index
        : never
    : never;
}[number];

// unknown admits the declaration; never rejects any; SelawsTypeError names the defect.
type ClosedTransitions<Transitions extends readonly Protocol.Transition[]> =
  IsAny<Transitions> extends true
    ? never
    : [Transitions] extends [never]
      ? never
      : true extends IsUnion<Transitions>
        ? SelawsTypeError<"Protocol.define() requires a single exact transition tuple, not a union of relations.">
        : true extends IsMutableArray<Transitions>
          ? SelawsTypeError<"Protocol.define() requires a readonly outer tuple (pass a tuple literal or use 'as const').">
          : true extends IsMutableArray<Transitions[number]>
            ? SelawsTypeError<"Protocol.define() requires readonly [from, label, to] triples (use 'as const').">
            : number extends [...Transitions]["length"]
              ? SelawsTypeError<"Protocol.define() requires a finite tuple of [from, label, to] triples, not an open-length array or an array with extra properties.">
              : [InvalidTransitionEntry<Transitions>] extends [never]
                ? [DuplicateTransition<Transitions>] extends [never]
                  ? unknown
                  : SelawsTypeError<"Protocol.define() transitions must be unique under SameValueZero.">
                : SelawsTypeError<"Protocol.define() transitions must be [from, label, to] triples of single raw literal strings, numbers, bigints, or booleans (no broad types, unions, symbols, enums, or branded scalars).">;

type StatesOf<Transitions extends readonly Protocol.Transition[]> = Transitions[number][
  | 0
  | 2];

type LabelsOf<Transitions extends readonly Protocol.Transition[]> =
  Transitions[number][1];

// Every member occurs at least once; the type leaves order and count open.
type Listed<T> = [T] extends [never] ? readonly [] : readonly [T, ...T[]];

// A member of the query is found at once; the rest are enums and branded scalars.
type Asks<Query, Member> = Member extends Query
  ? true
  : [Extract<Query, Member>] extends [never]
    ? false
    : true;

type NextOf<One, From, Via> = One extends readonly [
  infer Source,
  infer EdgeLabel,
  infer To,
]
  ? Asks<From, Source> extends true
    ? Asks<Via, EdgeLabel> extends true
      ? To
      : never
    : never
  : never;

// Only reachable through Protocol.Targets: inlined into a consumer declaration, T and
// Whole would become one parameter and every query would read as a single one.
type Several<T, Whole = T> = 0 extends 1 & T
  ? true
  : T extends Whole
    ? [Whole] extends [T]
      ? false
      : true
    : never;

/** Runtime membership and projections of one exact immutable labeled transition relation. */
export type Protocol<Transitions extends readonly Protocol.Transition[]> = {
  /** The states occurring in the relation, in order of first occurrence. */
  readonly states: Vocabulary<Listed<StatesOf<Transitions>>>;
  /** The labels occurring in the relation, in order of first occurrence. */
  readonly labels: Vocabulary<Listed<LabelsOf<Transitions>>>;
  /** Returns the frozen admissible targets for `(from, label)` (possibly empty). */
  readonly targets: {
    // On the function, because relations over the same states otherwise look alike once
    // it is detached. Invariant: a wider relation type would misstate the targets.
    readonly "~selaws.protocol.transitions"?: (
      this: void,
      transitions: Transitions,
    ) => Transitions;
    <From extends StatesOf<Transitions>, Via extends LabelsOf<Transitions>>(
      this: void,
      from: From,
      label: Via,
    ): Protocol.Targets<Protocol<Transitions>, From, Via>;
  };
  /** Tests whether `(from, label, to)` is declared in this relation (SameValueZero). */
  readonly allows: (
    this: void,
    from: StatesOf<Transitions>,
    label: LabelsOf<Transitions>,
    to: StatesOf<Transitions>,
  ) => boolean;
};

type TransitionsOf<Relation> =
  IsAny<Relation> extends true
    ? never
    : Relation extends {
          readonly targets: {
            readonly "~selaws.protocol.transitions"?: (
              this: void,
              transitions: never,
            ) => infer Transitions;
          };
        }
      ? Extract<Transitions, readonly Protocol.Transition[]>
      : never;

const noTargets: readonly RawScalar[] = Object.freeze([]);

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
export const define = <const Transitions extends readonly Protocol.Transition[]>(
  transitions: Transitions & ClosedTransitions<Transitions>,
): Protocol<Transitions> => {
  if (!Array.isArray(transitions)) {
    throw new TypeError("Protocol declarations must be arrays.");
  }

  const relation = new Map<RawScalar, Map<RawScalar, readonly RawScalar[]>>();
  const states = new Set<RawScalar>();
  const labels = new Set<RawScalar>();
  const targets = (from: RawScalar, label: RawScalar): readonly RawScalar[] =>
    relation.get(from)?.get(label) ?? noTargets;

  for (let index = 0; index < transitions.length; index += 1) {
    const transition: unknown = transitions[index];

    if (!Array.isArray(transition) || transition.length !== 3) {
      throw new TypeError("Protocol transitions must be [from, label, to] triples.");
    }

    const from = transition[0];
    const label = transition[1];
    const to = transition[2];
    const known = targets(from, label);
    const next = new Set<RawScalar>(known).add(to);

    if (next.size === known.length) {
      throw new TypeError("Protocol transitions must be unique.");
    }

    const byLabel = relation.get(from) ?? new Map<RawScalar, readonly RawScalar[]>();
    relation.set(from, byLabel.set(label, Object.freeze([...next])));
    states.add(from).add(to);
    labels.add(label);
  }

  // Vocabulary owns which values can be a state or a label.
  return Object.freeze({
    states: Vocabulary.define([...states] as never),
    labels: Vocabulary.define([...labels] as never),
    targets,
    allows: (from: RawScalar, label: RawScalar, to: RawScalar): boolean =>
      targets(from, label).includes(to),
  }) as unknown as Protocol<Transitions>;
};

type ProtocolFacade = Readonly<{
  define: typeof define;
}>;

/** Exact finite admissible labeled transition relations. */
export const Protocol: ProtocolFacade = Object.freeze({
  define,
});

export namespace Protocol {
  /** One admissible labeled transition. */
  export type Transition<
    From extends RawScalar = RawScalar,
    Via extends RawScalar = RawScalar,
    To extends RawScalar = RawScalar,
  > = readonly [from: From, label: Via, to: To];

  /**
   * The targets of one query on a defined relation.
   *
   * One state and one label list exactly their targets, which are distinct because
   * transitions are unique. A query over several only knows the union of theirs.
   */
  export type Targets<
    Relation,
    From extends StatesOf<TransitionsOf<Relation>>,
    Via extends LabelsOf<TransitionsOf<Relation>>,
  > = true extends Several<Relation> | Several<From> | Several<Via>
    ? readonly NextOf<TransitionsOf<Relation>[number], From, Via>[]
    : [NextOf<TransitionsOf<Relation>[number], From, Via>] extends [never]
      ? readonly []
      : true extends Several<NextOf<TransitionsOf<Relation>[number], From, Via>>
        ? readonly [
            NextOf<TransitionsOf<Relation>[number], From, Via>,
            ...NextOf<TransitionsOf<Relation>[number], From, Via>[],
          ]
        : readonly [NextOf<TransitionsOf<Relation>[number], From, Via>];
}
