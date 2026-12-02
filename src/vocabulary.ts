import type { IsAny, SelawsTypeError } from "./internal/diagnostic.js";
import {
  type IsMutableArray,
  type IsUnion,
  isScalar,
  type Scalar,
  type SingleScalar,
} from "./internal/scalar.js";

type InvalidMember<Members extends readonly Scalar[]> = {
  [Index in keyof Members]: [SingleScalar<Members[Index]>] extends [never]
    ? Index
    : never;
}[number];

// Raw literal types are canonical (`-0` is `0`, `0x1n` is `1n`), so equal keys
// coincide exactly with SameValueZero-equal members.
type MemberKey<Member> = Member extends string
  ? `s${Member}`
  : Member extends number
    ? `n${Member}`
    : Member extends bigint
      ? `b${Member}`
      : `o${Member & boolean}`;

type MemberPositions<Members extends readonly Scalar[]> = {
  [Index in keyof Members as Index extends `${number}`
    ? MemberKey<Members[Index]>
    : never]: Index;
};

// Each position must be the only position recorded for its member key.
type DuplicateMember<
  Members extends readonly Scalar[],
  Positions extends Readonly<Record<string, unknown>> = MemberPositions<Members>,
> = {
  [Index in keyof Members]: Index extends `${number}`
    ? [Positions[MemberKey<Members[Index]>]] extends [Index]
      ? never
      : Index
    : never;
}[number];

type ExactMembers<Members extends readonly Scalar[]> =
  IsAny<Members> extends true
    ? never
    : true extends IsUnion<Members>
      ? SelawsTypeError<"Vocabulary.define() requires a single exact tuple, not a union of arrays.">
      : true extends IsMutableArray<Members>
        ? SelawsTypeError<"Vocabulary.define() requires a readonly tuple (pass an array literal or use 'as const').">
        : number extends Members["length"]
          ? SelawsTypeError<"Vocabulary.define() requires a finite tuple, not an open-length array.">
          : [InvalidMember<Members>] extends [never]
            ? [DuplicateMember<Members>] extends [never]
              ? unknown
              : SelawsTypeError<"Vocabulary.define() members must be unique under SameValueZero (e.g. 0 and -0 collide).">
            : SelawsTypeError<"Vocabulary.define() members must be single raw literal strings, numbers, bigints, or booleans (no unions, symbols, enums, or branded scalars).">;

/** One finite scalar vocabulary, independent of nominal identity or a relation. */
export interface Vocabulary<Members extends readonly Scalar[]> {
  // The false branch of has() would be unsound after widening the member set.
  readonly "~selaws.vocabulary.members"?: (members: Members) => Members;
  readonly values: readonly [...Members];
  /** Tests exact membership; both branches use the same immutable snapshot. */
  readonly has: (value: unknown) => value is Members[number];
}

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
export const define = <const Members extends readonly Scalar[]>(
  members: Members & ExactMembers<Members>,
): Vocabulary<Members> => {
  if (!Array.isArray(members)) {
    throw new TypeError("Vocabulary declarations must be arrays.");
  }
  const values: Scalar[] = [];
  const set = new Set<unknown>();
  const length = members.length;
  for (let index = 0; index < length; index += 1) {
    if (!Object.hasOwn(members, index)) {
      throw new TypeError("Vocabulary declarations must contain own members.");
    }
    const value: unknown = members[index];
    if (!isScalar(value)) {
      throw new TypeError("Vocabulary members must be scalar values.");
    }
    if (set.has(value)) {
      throw new TypeError("Vocabulary members must be unique.");
    }
    set.add(value);
    values.push(value);
  }

  return Object.freeze({
    values: Object.freeze(values) as unknown as readonly [...Members],
    has: (value: unknown): value is Members[number] => set.has(value),
  });
};

type VocabularyFacade = Readonly<{ define: typeof define }>;

/** Exact finite scalar vocabularies. */
export const Vocabulary: VocabularyFacade = Object.freeze({ define });
