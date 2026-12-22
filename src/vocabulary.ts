import type { IsAny, SelawsTypeError } from "./internal/diagnostic.js";
import type {
  IsMutableArray,
  IsUnion,
  RawScalar,
  ScalarKey,
  SingleScalar,
} from "./internal/scalar.js";

type InvalidMember<Members extends readonly RawScalar[]> = {
  [Index in keyof Members]: [SingleScalar<Members[Index]>] extends [never]
    ? Index
    : never;
}[number];

type MemberPositions<Members extends readonly RawScalar[]> = {
  [Index in keyof Members as Index extends `${number}`
    ? ScalarKey<Members[Index]>
    : never]: Index;
};

// Each position must be the only position recorded for its member key.
type DuplicateMember<
  Members extends readonly RawScalar[],
  Positions extends Readonly<Record<string, unknown>> = MemberPositions<Members>,
> = {
  [Index in keyof Members]: Index extends `${number}`
    ? [Positions[ScalarKey<Members[Index]>]] extends [Index]
      ? never
      : Index
    : never;
}[number];

type ExactMembers<Members extends readonly RawScalar[]> =
  IsAny<Members> extends true
    ? never
    : [Members] extends [never]
      ? never
      : true extends IsUnion<Members>
        ? SelawsTypeError<"Vocabulary.define() requires a single exact tuple, not a union of arrays.">
        : true extends IsMutableArray<Members>
          ? SelawsTypeError<"Vocabulary.define() requires a readonly tuple (pass an array literal or use 'as const').">
          : number extends [...Members]["length"]
            ? SelawsTypeError<"Vocabulary.define() requires a finite tuple, not an open-length array or an array with extra properties.">
            : [InvalidMember<Members>] extends [never]
              ? [DuplicateMember<Members>] extends [never]
                ? unknown
                : SelawsTypeError<"Vocabulary.define() members must be unique under SameValueZero (e.g. 0 and -0 collide).">
              : SelawsTypeError<"Vocabulary.define() members must be single raw literal strings, numbers, bigints, or booleans (no unions, symbols, enums, or branded scalars).">;

/** One finite scalar vocabulary, independent of nominal identity or a relation. */
export type Vocabulary<Members extends readonly RawScalar[]> = {
  readonly values: readonly [...Members];
  /** Tests exact membership; both branches use the same immutable snapshot. */
  readonly has: {
    // Invariant: a rejection by fewer members would exclude all of a wider set.
    readonly "~selaws.vocabulary.members"?: (this: void, members: Members) => Members;
    // The type parameter carries no value. It differs between vocabularies, so a union of
    // them is not callable: a rejection by one would seem to exclude the members of both.
    <_Members extends Members[number]>(
      this: void,
      value: unknown,
    ): value is Members[number];
  };
};

const rawKinds: readonly string[] = ["string", "number", "bigint", "boolean"];

/**
 * Snapshots a finite readonly tuple of distinct raw literal scalars (`string`,
 * `number`, `bigint`, or `boolean`) into frozen `values` and a SameValueZero
 * type guard `has`.
 *
 * Duplicate values (including `0` and `-0`) are rejected both statically and
 * at runtime. Pass an array literal or a `readonly` tuple (`as const`).
 *
 * @example
 * ```ts
 * const Status = Vocabulary.define(["open", "closed"]);
 * type Status = (typeof Status.values)[number];
 * const status: Status | undefined = Status.has(raw) ? raw : undefined;
 * ```
 */
export const define = <const Members extends readonly RawScalar[]>(
  members: Members & ExactMembers<Members>,
): Vocabulary<Members> => {
  if (!Array.isArray(members)) {
    throw new TypeError("Vocabulary declarations must be arrays.");
  }
  const set = new Set<unknown>();

  for (let index = 0; index < members.length; index += 1) {
    const value: unknown = members[index];

    if (!rawKinds.includes(typeof value)) {
      throw new TypeError(
        "Vocabulary members must be strings, numbers, bigints, or booleans.",
      );
    }

    if (set.has(value)) {
      throw new TypeError("Vocabulary members must be unique.");
    }

    set.add(value);
  }

  return Object.freeze({
    values: Object.freeze([...set]) as unknown as readonly [...Members],
    has: (value: unknown): value is Members[number] => set.has(value),
  });
};

type VocabularyFacade = Readonly<{ define: typeof define }>;

/** Exact finite scalar vocabularies. */
export const Vocabulary: VocabularyFacade = Object.freeze({ define });
