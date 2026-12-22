import { Evidence } from "../src/evidence.js";
import { Identity, type Scalar } from "../src/identity.js";

import type {
  Equal,
  Assert as Expect,
  Extends,
  IsNever,
  Untyped,
} from "./_type-assert.js";

// Low-level declaration-owned kernel ------------------------------------------

const userIdKey: unique symbol = Symbol("UserId");
const orderIdKey: unique symbol = Symbol("OrderId");
const nonEmptyKey: unique symbol = Symbol("NonEmpty");
const asciiKey: unique symbol = Symbol("Ascii");

type UserId = Identity<string, typeof userIdKey>;
type OrderId = Identity<string, typeof orderIdKey>;
type NonEmpty<Value extends Scalar> = Evidence<Value, typeof nonEmptyKey>;
type Ascii<Value extends Scalar> = Evidence<Value, typeof asciiKey>;

const formUserId = Identity.string(userIdKey);
const establishNonEmpty = Evidence.string(nonEmptyKey, true);
const establishAscii = Evidence.string(asciiKey, true);

const UserId = {
  fromString(value: string): UserId {
    return formUserId(value);
  },
};

const NonEmpty = {
  check<Value extends string>(value: Value) {
    return value.length > 0 ? establishNonEmpty(value) : undefined;
  },
};

const userId = UserId.fromString("user-1");
const rawString: string = userId;
const sameUserId: UserId = userId;

// @ts-expect-error distinct declaration-owned identities are incompatible
const wrongIdentity: OrderId = userId;

// @ts-expect-error a raw carrier does not acquire identity accidentally
const forgedIdentity: UserId = "user-1";

const nonEmptyUserId = NonEmpty.check(userId);

if (nonEmptyUserId !== undefined) {
  const identitySurvivesEvidence: UserId = nonEmptyUserId;
  const factIsVisible: NonEmpty<UserId> = nonEmptyUserId;
  const asciiUserId = establishAscii(nonEmptyUserId);

  const bothFacts: NonEmpty<Ascii<UserId>> = asciiUserId;
  const sameIdentity: UserId = asciiUserId;

  const transformed = asciiUserId.trim();

  // @ts-expect-error arbitrary transformations do not preserve established evidence
  const transformedStillNonEmpty: NonEmpty<string> = transformed;

  void identitySurvivesEvidence;
  void factIsVisible;
  void bothFacts;
  void sameIdentity;
  void transformedStillNonEmpty;
}

const nonEmptyRaw = NonEmpty.check("fixed");
if (nonEmptyRaw !== undefined) {
  const reminted = formUserId(nonEmptyRaw);
  const identity: UserId = reminted;
  const preservedFact: NonEmpty<string> = reminted;

  void identity;
  void preservedFact;
}

type NestedFacts = Evidence<Evidence<string, typeof nonEmptyKey>, typeof asciiKey>;
type OtherOrder = Evidence<Evidence<string, typeof asciiKey>, typeof nonEmptyKey>;

type _factOrderIsIrrelevant = Expect<Extends<NestedFacts, OtherOrder>>;
type _factOrderIsIrrelevantBack = Expect<Extends<OtherOrder, NestedFacts>>;

// Evidence is a set of facts, so a union of tokens names every fact in it.
type _unionEvidenceIsEveryFact = Expect<
  Extends<Evidence<string, typeof nonEmptyKey | typeof asciiKey>, NestedFacts>
>;
type _unionEvidenceIsEveryFactBack = Expect<
  Extends<NestedFacts, Evidence<string, typeof nonEmptyKey | typeof asciiKey>>
>;

// An identity is one of a partition, so a union of tokens names either of them
// and an intersection of two names nothing.
type UserOrOrder = Identity<string, typeof userIdKey | typeof orderIdKey>;
type _eitherIdentity = Expect<Extends<UserId | OrderId, UserOrOrder>>;
type _eitherIdentityIsNotOne = Expect<
  Extends<UserOrOrder, UserId> extends true ? false : true
>;
type _identitiesAreDisjoint = Expect<IsNever<UserId & OrderId>>;

declare const dynamicSymbolBrand: unique symbol;
type DynamicSymbol = symbol & {
  readonly [dynamicSymbolBrand]: true;
};

// A broad token names no particular identity or fact.
type _broadIdentityIsNotOne = Expect<
  Extends<Identity<string, symbol>, UserId> extends true ? false : true
>;
type _broadEvidenceIsNotOne = Expect<
  Extends<Evidence<string, symbol>, NonEmpty<string>> extends true ? false : true
>;
type _dynamicIdentityIsNotOne = Expect<
  Extends<Identity<string, DynamicSymbol>, UserId> extends true ? false : true
>;
type _dynamicEvidenceIsNotOne = Expect<
  Extends<Evidence<string, DynamicSymbol>, NonEmpty<string>> extends true ? false : true
>;
type _emptyEvidenceIsNotOne = Expect<
  Extends<Evidence<string, never>, NonEmpty<string>> extends true ? false : true
>;

// Two installed copies of the package agree on the structural declaration.
type ForeignUserId = string & { readonly "~selaws.identity": typeof userIdKey };
declare const foreignUserId: ForeignUserId;
const duplicatePackageCompatible: UserId = foreignUserId;

const sharedStrictKey: unique symbol = Symbol("SharedStrict");
type SharedStrictIdentity = Identity<string, typeof sharedStrictKey>;
type SharedStrictEvidence = Evidence<SharedStrictIdentity, typeof sharedStrictKey>;
declare const sharedStrictIdentity: SharedStrictIdentity;

// @ts-expect-error identity alone does not establish evidence, even with the same token
const sharedStrictEvidenceForgery: SharedStrictEvidence = sharedStrictIdentity;

declare const sharedStrictEvidence: SharedStrictEvidence;
const sharedStrictIdentitySurvives: SharedStrictIdentity = sharedStrictEvidence;

declare const broadSymbol: symbol;

// @ts-expect-error broad symbol values do not identify one declaration-owned identity
Identity.string(broadSymbol);

declare const unionSymbol: typeof userIdKey | typeof orderIdKey;

// @ts-expect-error a union of symbols is not one identity token
Identity.string(unionSymbol);

declare const dynamicSymbol: DynamicSymbol;

// @ts-expect-error a symbol subtype can still denote multiple runtime symbols
Identity.string(dynamicSymbol);

// @ts-expect-error stable evidence requires one declaration-owned symbol
Evidence.string(dynamicSymbol, () => true);

// @ts-expect-error aggregate objects are outside the stable scalar phantom kernel
type _invalidObjectIdentity = Identity<{ id: string }, typeof userIdKey>;

// Local facade ----------------------------------------------------------------

const localUserIdKey: unique symbol = Symbol("UserId");
const localOrderIdKey: unique symbol = Symbol("OrderId");
const localNonEmptyKey: unique symbol = Symbol("NonEmpty");
const localAsciiKey: unique symbol = Symbol("Ascii");

const LocalUserId = Identity.string(localUserIdKey);
type LocalUserId = Identity.Value<typeof LocalUserId>;

const LocalOrderId = Identity.string(localOrderIdKey);
type LocalOrderId = Identity.Value<typeof LocalOrderId>;

const localUserId = LocalUserId("user-1");
const localOrderId = LocalOrderId("order-1");

const localUserIdAsString: string = localUserId;
const localUserIdAgain: LocalUserId = localUserId;

// @ts-expect-error different local declarations remain incompatible
const localWrongIdentity: LocalUserId = localOrderId;

// @ts-expect-error raw carrier does not acquire local identity accidentally
const localForgedIdentity: LocalUserId = "user-1";

declare const unknownInput: unknown;
// @ts-expect-error an open formation accepts only its carrier
LocalUserId(unknownInput);

const checkedUserIdKey: unique symbol = Symbol("CheckedUserId");
const CheckedUserId = Identity.string(checkedUserIdKey, (value) =>
  value.startsWith("user_"),
);
type CheckedUserId = Identity.Value<typeof CheckedUserId>;

const checkedGood = CheckedUserId("user_1");
const checkedBad = CheckedUserId("bad");
const checkedUnknown = CheckedUserId(unknownInput);

const checkedGoodMaybe: CheckedUserId | undefined = checkedGood;
const checkedBadMaybe: CheckedUserId | undefined = checkedBad;
const checkedUnknownMaybe: CheckedUserId | undefined = checkedUnknown;

const LocalNonEmpty = Evidence.string(localNonEmptyKey, (value) => value.length > 0);
const LocalAscii = Evidence.string(localAsciiKey, (value) =>
  [...value].every((character) => character.charCodeAt(0) <= 0x7f),
);

type _factCarrierMismatchRejected = Expect<
  IsNever<number & Evidence.Value<typeof LocalNonEmpty>>
>;
type _arbitraryCallableIsNotIdentityDeclaration = Expect<
  IsNever<Identity.Value<(value: unknown) => string>>
>;
type _arbitraryCallableIsNotEvidenceDeclaration = Expect<
  IsNever<Evidence.Value<(value: unknown) => string>>
>;

const localNonEmptyUserId = LocalNonEmpty(localUserId);

if (localNonEmptyUserId !== undefined) {
  const identitySurvivesFact: LocalUserId = localNonEmptyUserId;
  const factType: LocalUserId & Evidence.Value<typeof LocalNonEmpty> =
    localNonEmptyUserId;

  const localAsciiUserId = LocalAscii(localNonEmptyUserId);

  if (localAsciiUserId !== undefined) {
    const bothFacts: LocalUserId &
      Evidence.Value<typeof LocalNonEmpty> &
      Evidence.Value<typeof LocalAscii> = localAsciiUserId;
    const sameIdentity: LocalUserId = localAsciiUserId;

    const transformed = localAsciiUserId.trim();

    // @ts-expect-error transformations do not preserve established evidence
    const transformedStillProven: Evidence.Value<typeof LocalNonEmpty> = transformed;

    void bothFacts;
    void sameIdentity;
    void transformedStillProven;
  }

  void identitySurvivesFact;
  void factType;
}

const sameDescriptionAKey: unique symbol = Symbol("SameDescription");
const sameDescriptionBKey: unique symbol = Symbol("SameDescription");
const SameDescriptionA = Identity.string(sameDescriptionAKey);
const SameDescriptionB = Identity.string(sameDescriptionBKey);
type SameDescriptionA = Identity.Value<typeof SameDescriptionA>;
type SameDescriptionB = Identity.Value<typeof SameDescriptionB>;
declare const sameDescriptionA: SameDescriptionA;

// @ts-expect-error symbol description spelling does not create semantic identity
const sameDescriptionB: SameDescriptionB = sameDescriptionA;
void sameDescriptionB;

// One value has one identity. A second formation is an error in every position.
// @ts-expect-error a user id is not an order id
LocalOrderId(localUserId);
// @ts-expect-error a checked formation refuses another identity too
CheckedUserId(localUserId);
declare const maybeIdentified: string | LocalUserId;
// @ts-expect-error one member of the union already has another identity
LocalOrderId(maybeIdentified);
// @ts-expect-error one member of the union already has another identity
CheckedUserId(maybeIdentified);
declare const localUserIds: readonly LocalUserId[];
// @ts-expect-error point-free use is the same formation
localUserIds.map(LocalOrderId);
const rawAgain = LocalOrderId(localUserId as string);
const sameAgain: LocalUserId = LocalUserId(localUserId);
const rawFormed: LocalOrderId = rawAgain;
// @ts-expect-error two identities never overlap, so the comparison is a mistake
void (localUserId === localOrderId);

const sameLocalToken = Symbol("SameLocal");
const SameLocalA = Identity.string(sameLocalToken);
const SameLocalB = Identity.string(sameLocalToken);
type SameLocalA = Identity.Value<typeof SameLocalA>;
type SameLocalB = Identity.Value<typeof SameLocalB>;
declare const sameLocalA: SameLocalA;
const sameLocalForward: SameLocalB = sameLocalA;

const sameFactToken = Symbol("SameFact");
const SameFactA = Evidence.string(sameFactToken, (value) => value.length > 0);
const SameFactB = Evidence.string(sameFactToken, (value) => value.length > 0);
const sameFact = SameFactA("value");
if (sameFact !== undefined) {
  const sameFactForward: Evidence.Value<typeof SameFactB> = sameFact;
  void sameFactForward;
}

declare const broadLocalSymbol: symbol;

// @ts-expect-error local factories require one unique symbol identity
Identity.string(broadLocalSymbol);

// @ts-expect-error local fact factories require one unique symbol identity
Evidence.string(broadLocalSymbol, (value) => value.length > 0);

// @ts-expect-error local identity factories do not accept string contracts
Identity.string("example.domain/UserId@1");

// @ts-expect-error local evidence factories do not accept string contracts
Evidence.string("example.fact/NonEmpty@1", (value) => value.length > 0);

// Shared facade ---------------------------------------------------------------

const SharedUserId = Identity.shared.string("example.domain/UserId@1");
type SharedUserId = Identity.Value<typeof SharedUserId>;

const SharedUserIdAgain = Identity.shared.string("example.domain/UserId@1");
type SharedUserIdAgain = Identity.Value<typeof SharedUserIdAgain>;

declare const sharedUserId: SharedUserId;
const sharedCompatible: SharedUserIdAgain = sharedUserId;

const SharedOrderId = Identity.shared.string("example.domain/OrderId@1");
type SharedOrderId = Identity.Value<typeof SharedOrderId>;

// @ts-expect-error distinct shared contracts remain distinct identities
const sharedWrongIdentity: SharedOrderId = sharedUserId;

const SharedNonEmpty = Evidence.shared.string(
  "example.fact/NonEmpty@1",
  (value) => value.length > 0,
);
const SharedNonEmptyAgain = Evidence.shared.string(
  "example.fact/NonEmpty@1",
  (value) => value.length > 0,
);

const sharedProven = SharedNonEmpty(sharedUserId);
if (sharedProven !== undefined) {
  const sharedIdentitySurvives: SharedUserId = sharedProven;
  const sharedFactCompatible: SharedUserId &
    Evidence.Value<typeof SharedNonEmptyAgain> = sharedProven;

  void sharedIdentitySurvives;
  void sharedFactCompatible;
}

type ForeignSharedUserId = string & {
  readonly "~selaws.identity": "example.domain/UserId@1";
};
declare const foreignSharedUserId: ForeignSharedUserId;
const sharedDuplicatePackageCompatible: SharedUserId = foreignSharedUserId;

type ForeignSharedNonEmpty<Value extends string> = Value & {
  readonly "~selaws.evidence": { readonly "example.fact/NonEmpty@1": true };
};
declare const foreignSharedNonEmpty: ForeignSharedNonEmpty<SharedUserId>;
const sharedEvidenceCompatible: SharedUserId & Evidence.Value<typeof SharedNonEmpty> =
  foreignSharedNonEmpty;

declare const broadName: string;

// @ts-expect-error shared contracts require one concrete literal
Identity.shared.string(broadName);

declare const unionName: "A" | "B";

// @ts-expect-error a union is not one shared contract identity
Identity.shared.string(unionName);

declare const templateName: `Domain:${string}`;

// @ts-expect-error a template pattern can denote multiple shared contracts
Identity.shared.string(templateName);

declare const dynamicNameBrand: unique symbol;
type DynamicName = string & {
  readonly [dynamicNameBrand]: true;
};
declare const dynamicName: DynamicName;

// @ts-expect-error a branded broad string is not one shared contract
Identity.shared.string(dynamicName);

// @ts-expect-error fact contracts use the same single-name rule
Evidence.shared.string(templateName, (value) => value.length > 0);

// @ts-expect-error shared identity factories do not accept symbol tokens
Identity.shared.string(localUserIdKey);

// @ts-expect-error shared evidence factories do not accept symbol tokens
Evidence.shared.string(localNonEmptyKey, (value) => value.length > 0);

type _localAndSharedAreDistinct = Expect<
  Equal<LocalUserId, SharedUserId> extends false ? true : false
>;

void rawString;
void sameUserId;
void wrongIdentity;
void forgedIdentity;
void duplicatePackageCompatible;
void sharedStrictEvidenceForgery;
void sharedStrictIdentitySurvives;
void localUserIdAsString;
void localUserIdAgain;
void localWrongIdentity;
void localForgedIdentity;
void checkedGoodMaybe;
void checkedBadMaybe;
void checkedUnknownMaybe;
void sameAgain;
void rawFormed;
void sameLocalForward;
void sharedCompatible;
void sharedWrongIdentity;
void sharedDuplicatePackageCompatible;
void sharedEvidenceCompatible;

// A never token declares no fact.
declare const neverToken: never;
const neverLocalFact = Evidence.string(neverToken, () => true);
type _NeverLocalFactIsNoFact = Expect<
  Extends<Evidence.Value<typeof neverLocalFact>, NonEmpty<string>> extends true
    ? false
    : true
>;
const neverSharedFact = Evidence.shared.string(neverToken, () => true);
type _NeverSharedFactIsNoFact = Expect<
  Extends<
    Evidence.Value<typeof neverSharedFact>,
    Evidence.Value<typeof SharedNonEmpty>
  > extends true
    ? false
    : true
>;

// an any declaration cannot forge an Evidence.Value or Identity.Value type
type _AnyDomainRejectedByIdentityValue = Expect<IsNever<Identity.Value<Untyped>>>;
type _AnyFactRejectedByEvidenceValue = Expect<IsNever<Evidence.Value<Untyped>>>;
type _MixedUnionKeepsTheCarrierPart = Expect<
  Equal<
    (string | number) & Evidence.Value<typeof LocalNonEmpty>,
    Evidence.Value<typeof LocalNonEmpty>
  >
>;
type _UnionDistributes = Expect<
  Equal<
    ("a" | "b") & Evidence.Value<typeof LocalNonEmpty>,
    Evidence<"a" | "b", typeof localNonEmptyKey>
  >
>;

// any scalar inputs do not erase brands or fabricate never/undefined
declare const anyScalarInput: Untyped;

const localOpenAny = LocalUserId(anyScalarInput);
type _LocalOpenAny = Expect<Equal<typeof localOpenAny, LocalUserId>>;

const localCheckedAny = CheckedUserId(anyScalarInput);
type _LocalCheckedAny = Expect<
  Equal<typeof localCheckedAny, Identity.Value<typeof CheckedUserId> | undefined>
>;

const sharedOpenAny = SharedUserId(anyScalarInput);
type _SharedOpenAny = Expect<Equal<typeof sharedOpenAny, SharedUserId>>;

const SharedCheckedUserId = Identity.shared.string(
  "example.domain/CheckedUserId@1",
  (value) => value.length > 0,
);
const sharedCheckedAny = SharedCheckedUserId(anyScalarInput);
type _SharedCheckedAny = Expect<
  Equal<typeof sharedCheckedAny, Identity.Value<typeof SharedCheckedUserId> | undefined>
>;

const localFactAny = LocalNonEmpty(anyScalarInput);
type _LocalFactAny = Expect<
  Equal<typeof localFactAny, Evidence.Value<typeof LocalNonEmpty> | undefined>
>;

const sharedFactAny = SharedNonEmpty(anyScalarInput);
type _SharedFactAny = Expect<
  Equal<typeof sharedFactAny, Evidence.Value<typeof SharedNonEmpty> | undefined>
>;

// Point-free, a formation is assignable only where its claims hold.
const totalOnCarrier: (value: string) => LocalUserId = LocalUserId;
// @ts-expect-error an open formation does not accept another carrier
const totalOnNumber: (value: number) => LocalUserId = LocalUserId;
// @ts-expect-error an open formation does not accept an unknown input
const totalOnUnknown: (value: unknown) => LocalUserId = LocalUserId;
// @ts-expect-error a checked formation can reject
const checkedAsTotal: (value: string) => CheckedUserId = CheckedUserId;
// @ts-expect-error a checked fact can be refused
const factAsTotal: (value: string) => Evidence.Value<typeof LocalNonEmpty> =
  LocalNonEmpty;
const checkedAsPartial: (value: unknown) => CheckedUserId | undefined = CheckedUserId;
void [totalOnCarrier, totalOnNumber, totalOnUnknown, checkedAsTotal, factAsTotal];
void checkedAsPartial;

// An any condition may be a predicate, so it declares a checked fact.
const anyConditionFact = Evidence.string(localNonEmptyKey, anyScalarInput);
const anyConditionResult = anyConditionFact("value");
type _AnyConditionIsChecked = Expect<
  undefined extends typeof anyConditionResult ? true : false
>;

// A type guard narrows the carrier the declaration forms.
declare const isStatus: (value: unknown) => value is "open" | "closed";
const StatusId = Identity.string(localUserIdKey, isStatus);
type _GuardNarrowsCarrier = Expect<
  Equal<
    Identity.Value<typeof StatusId>,
    Identity<"open" | "closed", typeof localUserIdKey>
  >
>;

// Mixed unions keep the part that belongs to the carrier.
declare const mixedInput: "a" | 1;
const mixedFact = LocalNonEmpty(mixedInput);
type _MixedInput = Expect<
  Equal<typeof mixedFact, Evidence<"a", typeof localNonEmptyKey> | undefined>
>;

// A shared declaration has the same public type form as a local one.
type _SharedIdentityIsNameable = Expect<
  Equal<SharedUserId, Identity<string, "example.domain/UserId@1">>
>;

// No formation can rule out another identity in a type parameter; the caller passes
// the carrier type.
const formLocal = <Value extends string>(value: Value): LocalUserId => {
  // @ts-expect-error the type parameter might already have another identity
  LocalUserId(value);
  const carrier: string = value;
  return LocalUserId(carrier);
};
const formShared = <Value extends string>(value: Value): SharedUserId => {
  // @ts-expect-error the type parameter might already have another identity
  SharedUserId(value);
  const carrier: string = value;
  return SharedUserId(carrier);
};
const checkLocal = <Value extends string>(value: Value): CheckedUserId | undefined => {
  // @ts-expect-error the type parameter might already have another identity
  CheckedUserId(value);
  const carrier: string = value;
  return CheckedUserId(carrier);
};
const checkShared = <Value extends string>(
  value: Value,
): Identity.Value<typeof SharedCheckedUserId> | undefined => {
  // @ts-expect-error the type parameter might already have another identity
  SharedCheckedUserId(value);
  const carrier: string = value;
  return SharedCheckedUserId(carrier);
};
const proveLocal = <Value extends LocalUserId>(value: Value): Value | undefined =>
  LocalNonEmpty(value);
const proveShared = <Value extends LocalUserId>(value: Value): Value | undefined =>
  SharedNonEmpty(value);
void formLocal;
void formShared;
void checkLocal;
void checkShared;
void proveLocal;
void proveShared;

// An enum input keeps the members the checked carrier contains.
declare enum Status {
  Open = "open",
  Done = "done",
}
declare const status: Status;
const statusId = StatusId(status);
type _EnumInput = Expect<
  Equal<typeof statusId, Identity<Status.Open, typeof localUserIdKey> | undefined>
>;

// Only the predicate decides the carrier; an annotation cannot invent one.
// @ts-expect-error the predicate does not check for "a"
export const annotatedId: Identity.Checked<"a", typeof userIdKey> = Identity.string(
  userIdKey,
  (value) => value.length > 0,
);
// @ts-expect-error the predicate does not check for "a"
export const annotatedFact: Evidence.Checked<"a", typeof asciiKey> = Evidence.string(
  asciiKey,
  (value) => value.length > 0,
);
declare const partialGuard: {
  (value: string): boolean;
  (value: "zz"): value is "zz";
};
const PartialId = Identity.string(userIdKey, partialGuard);
type _PartialGuard = Expect<
  Equal<typeof PartialId, Identity.Checked<string, typeof userIdKey>>
>;
const MemberId = Identity.string(userIdKey, (value) => value === "a" || value === "b");
type _InferredGuard = Expect<
  Equal<typeof MemberId, Identity.Checked<"a" | "b", typeof userIdKey>>
>;

// A total formation throws outside its carrier, so it does not serve a wider one.
// @ts-expect-error a number would throw
export const widerId: Identity.Open<string | number, typeof userIdKey> = formUserId;
// @ts-expect-error a number would throw
export const widerFact: Evidence.Open<string | number, typeof nonEmptyKey> =
  establishNonEmpty;

// An enum overlaps a literal carrier on every compiler, computed members included. An
// ambient member without an initializer counts as computed.
declare enum Level {
  Low = 0,
  High = 1,
}
declare enum Computed {
  Value,
}
declare const level: Level;
declare const computed: Computed;
const LowLevel = Identity.number(userIdKey, (value): value is 0 | 9 => value === 0);
const lowLevel = LowLevel(level);
type _NumericEnum = Expect<Equal<IsNever<Exclude<typeof lowLevel, undefined>>, false>>;
const computedLevel = LowLevel(computed);
type _ComputedEnum = Expect<
  Equal<IsNever<Exclude<typeof computedLevel, undefined>>, false>
>;

// A narrowed type parameter may still have another identity.
export const formDefined = <Value extends string | undefined>(value: Value) =>
  // @ts-expect-error pass the value as its carrier type
  value === undefined ? undefined : formUserId(value);
export const formSingle = <Value extends string | string[]>(value: Value) =>
  // @ts-expect-error pass the value as its carrier type
  Array.isArray(value) ? undefined : formUserId(value);
// @ts-expect-error a total formation accepts only its carrier
formUserId(5);

// A guard over more than the carrier narrows to the part within it.
declare const mixedGuard: (value: unknown) => value is "open" | 1;
const OpenId = Identity.string(userIdKey, mixedGuard);
type _MixedGuard = Expect<
  Equal<typeof OpenId, Identity.Checked<"open", typeof userIdKey>>
>;

// A declaration generic in its predicate is narrowed by the predicate it receives.
const declareUser = <P extends (value: string) => boolean>(predicate: P) =>
  Identity.string(userIdKey, predicate);
const OpenUser = declareUser((value): value is "open" => value === "open");
type _GenericGuard = Expect<
  Equal<typeof OpenUser, Identity.Checked<"open", typeof userIdKey>>
>;
const AnyUser = declareUser((value) => value !== "");
type _GenericPredicate = Expect<
  Equal<typeof AnyUser, Identity.Checked<string, typeof userIdKey>>
>;

// NoInfer does not hide the identities of its union.
declare const textOrOther: NoInfer<string | Identity<string, typeof localUserIdKey>>;
// @ts-expect-error the input may have another identity
formUserId(textOrOther);
declare const optionalOther: typeof textOrOther | undefined;
// @ts-expect-error a member of the union may have another identity
OpenUser(optionalOther);

// A guard for another identity narrows nothing, because what it accepts is formed.
declare const isOther: (
  value: unknown,
) => value is "guest" | Identity<string, typeof localUserIdKey>;
const ReadUser = Identity.string(userIdKey, isOther);
type _OtherIdentityGuard = Expect<
  Equal<typeof ReadUser, Identity.Checked<string, typeof userIdKey>>
>;

// TypeScript keeps the type of a variable through ++ and --, not through += ---------

const countKey: unique symbol = Symbol("Count");
const Count = Identity.number(countKey, (value) => value > 0);
export const bump = (value: Identity.Value<typeof Count>) => {
  let count = value;
  count--;
  const kept: Identity.Value<typeof Count> = count;
  // @ts-expect-error the sum was never formed
  count += 1;
  return kept;
};

// A guard that claims one identity is typed to reject another --------------------------

declare const isUserId: (value: unknown) => value is UserId;
declare const otherId: OrderId;
const claimedKey: unique symbol = Symbol("Claimed");
const Claimed = Evidence.string(claimedKey, isUserId);
const claimed = Claimed(otherId);
type _Claimed = Expect<Equal<typeof claimed, undefined>>;

// A projected type is the formed type, also while the carrier and token are unresolved -

export const projectIdentity = <T extends string, K extends symbol>(
  value: Identity<T, K>,
): Identity.Value<Identity.Checked<T, K>> => value;
export const projectFormed = <T extends string, K extends symbol>(
  form: Identity.Checked<T, K>,
  input: unknown,
): Identity.Value<Identity.Checked<T, K>> | undefined => form(input);
export const projectEvidence = <T extends string, K extends symbol>(
  value: Evidence<T, K>,
): Evidence.Value<Evidence.Checked<T, K>> => value;

// TypeScript takes a branded primitive to be truthy before && ------------------------

const flagKey: unique symbol = Symbol("Flag");
const Flag = Identity.boolean(flagKey);
declare const flag: Identity.Value<typeof Flag>;
const both = flag && "yes";
type _Both = Expect<Equal<typeof both, "yes">>;
const chosen = flag ? "yes" : false;
type _Chosen = Expect<Equal<typeof chosen, "yes" | false>>;
