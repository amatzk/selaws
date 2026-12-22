import { Variant as RootVariant } from "../src/index.js";
import { Option as OptionFacade } from "../src/option.js";
import {
  define,
  payload,
  shared,
  unit,
  Variant as VariantFacade,
} from "../src/variant.js";

import type { Equal, Assert as Expect, IsNever, Untyped } from "./_type-assert.js";

const messageKey: unique symbol = Symbol("Message");
const Message = define(messageKey, [
  ["quit", unit],
  ["write", payload<string>()],
  ["move", payload<Readonly<{ x: number; y: number }>>()],
  ["explicitUndefined", payload<undefined>()],
]);

type Message = VariantFacade.Value<typeof Message>;
type RootMessage = RootVariant.Value<typeof Message>;
type _RootVariantType = Expect<Equal<RootMessage, Message>>;

type FakeFamily = {
  readonly make: {
    readonly forged: () => Readonly<{ tag: "forged"; value: 1 }>;
  };
};
type _FakeFamilyRejectedByNamespace = Expect<IsNever<VariantFacade.Value<FakeFamily>>>;

type WriteCase = VariantFacade.Case<Message, "write">;
type RootWriteCase = RootVariant.Case<Message, "write">;
type _WriteCaseTag = Expect<Equal<WriteCase["tag"], "write">>;
type _WriteCasePayload = Expect<Equal<WriteCase["value"], string>>;
type _RootCaseMatchesFocused = Expect<Equal<RootWriteCase, WriteCase>>;

type CaseByName<
  Value extends Readonly<{ tag: string }>,
  Name extends Value["tag"],
> = VariantFacade.Case<Value, Name>;
type _GenericCaseName = Expect<Equal<CaseByName<Message, "quit">["tag"], "quit">>;

// @ts-expect-error VariantFacade.Case accepts only names in the closed value union
type _MissingMessageCase = VariantFacade.Case<Message, "missing">;

const quit = Message.make.quit();
const write = Message.make.write("hello");
const writeAsCase: WriteCase = write;
const move = Message.make.move({ x: 1, y: 2 });
const explicitUndefined = Message.make.explicitUndefined(undefined);
void move;
void writeAsCase;

type _MessageTag = Expect<
  Equal<Message["tag"], "quit" | "write" | "move" | "explicitUndefined">
>;
type _QuitTag = Expect<Equal<typeof quit.tag, "quit">>;
type _WritePayloadIsDeclared = Expect<Equal<typeof write.value, string>>;
type _ExplicitUndefinedHasPayload = Expect<
  Equal<typeof explicitUndefined.value, undefined>
>;

const matched = Message.match(write, {
  quit: () => 0,
  write: (text) => text.length,
  move: ({ x, y }) => x + y,
  explicitUndefined: (value) => (value === undefined ? 1 : 0),
});
type _MatchResult = Expect<Equal<typeof matched, number>>;

declare const message: Message;
if (message.tag === "write") {
  const narrowedPayload: string = message.value;
  void narrowedPayload;
}

const impossibleKey: unique symbol = Symbol("Impossible");
const Impossible = define(impossibleKey, [["impossible", payload<never>()]]);
type Impossible = VariantFacade.Value<typeof Impossible>;
// @ts-expect-error an honestly typed never payload has no constructor argument
Impossible.make.impossible(undefined);
type _NeverPayloadFamilyIsNotEmpty = Expect<
  IsNever<Impossible> extends false ? true : false
>;

// @ts-expect-error every family case is required even when the value is narrowed
Message.match(write, {
  write: (text) => text.length,
});

// @ts-expect-error wrong payload
Message.make.write(123);

// @ts-expect-error unit cases accept no payload
Message.make.quit(undefined);

// @ts-expect-error payload cases require a payload even when it is undefined
Message.make.explicitUndefined();

const doorKey: unique symbol = Symbol("Door");
const paymentKey: unique symbol = Symbol("Payment");
const Door = define(doorKey, [
  ["open", unit],
  ["closed", unit],
]);
const Payment = define(paymentKey, [
  ["open", unit],
  ["closed", unit],
]);
type Door = VariantFacade.Value<typeof Door>;
type Payment = VariantFacade.Value<typeof Payment>;
type DoorOpen = VariantFacade.Case<Door, "open">;
type PaymentOpen = VariantFacade.Case<Payment, "open">;
declare const door: Door;
declare const doorOpen: DoorOpen;

// @ts-expect-error same case name does not erase distinct local family identity
const paymentOpen: PaymentOpen = doorOpen;
void paymentOpen;

// @ts-expect-error same shape does not erase distinct declaration-owned family identity
const payment: Payment = door;
void payment;

const sharedA = shared("example.variant/Shared@1", [
  ["left", payload<string>()],
  ["right", unit],
]);
const sharedB = shared("example.variant/Shared@1", [
  ["left", payload<string>()],
  ["right", unit],
]);
type SharedA = VariantFacade.Value<typeof sharedA>;
type SharedB = VariantFacade.Value<typeof sharedB>;
declare const sharedValueA: SharedA;
declare const sharedValueB: SharedB;
const sharedForward: SharedB = sharedValueA;
const sharedBackward: SharedA = sharedValueB;
void sharedForward;
void sharedBackward;

const sharedExtended = shared("example.variant/Shared@1", [
  ["left", payload<string>()],
  ["right", unit],
  ["extra", unit],
]);
type SharedExtended = VariantFacade.Value<typeof sharedExtended>;

// @ts-expect-error a different closed case universe is a different shared contract snapshot
const extendedFromOld: SharedExtended = sharedValueA;
// @ts-expect-error snapshot identity is symmetric rather than width-subtyped
const oldFromExtended: SharedA = {} as SharedExtended;
void extendedFromOld;
void oldFromExtended;

const sharedNarrow = shared("example.variant/PayloadVariance@1", [
  ["value", payload<"a">()],
]);
const sharedWide = shared("example.variant/PayloadVariance@1", [
  ["value", payload<string>()],
]);
type SharedNarrow = VariantFacade.Value<typeof sharedNarrow>;
type SharedWide = VariantFacade.Value<typeof sharedWide>;
declare const sharedNarrowValue: SharedNarrow;
declare const sharedWideValue: SharedWide;

// @ts-expect-error exact shared family signatures are invariant in payload type
const narrowAsWide: SharedWide = sharedNarrowValue;
// @ts-expect-error exact shared family signatures are invariant in payload type
const wideAsNarrow: SharedNarrow = sharedWideValue;
void narrowAsWide;
void wideAsNarrow;

const sharedToken: unique symbol = Symbol("Shared");
const StrictA = define(sharedToken, [["left", payload<string>()]]);
const StrictB = define(sharedToken, [["left", payload<string>()]]);
type StrictA = VariantFacade.Value<typeof StrictA>;
type StrictB = VariantFacade.Value<typeof StrictB>;
declare const strictA: StrictA;
declare const strictB: StrictB;
const strictForward: StrictB = strictA;
const strictBackward: StrictA = strictB;
void strictForward;
void strictBackward;

const otherToken: unique symbol = Symbol("Other");
const OtherStrict = define(otherToken, [["left", payload<string>()]]);
type OtherStrict = VariantFacade.Value<typeof OtherStrict>;

// @ts-expect-error declaration-owned family tokens remain distinct
const otherStrict: OtherStrict = strictA;
void otherStrict;

const emptyKey: unique symbol = Symbol("Empty");
const Empty = define(emptyKey, []);
type Empty = VariantFacade.Value<typeof Empty>;
type _EmptyIsNever = Expect<IsNever<Empty>>;

type AddPayload = {
  readonly left: Expr;
  readonly right: Expr;
};

const exprKey: unique symbol = Symbol("Expr");
const Expr = define(exprKey, [
  ["lit", payload<number>()],
  ["add", payload<AddPayload>()],
]);
type Expr = VariantFacade.Value<typeof Expr>;

const one: Expr = Expr.make.lit(1);
const two: Expr = Expr.make.add({ left: one, right: one });
void two;

type ConsPayload<T> = {
  readonly head: T;
  readonly tail: VariantFacade.Value<ReturnType<typeof List<T>>>;
};

const listKey: unique symbol = Symbol("List");
const List = <T>() =>
  define(listKey, [
    ["nil", unit],
    ["cons", payload<ConsPayload<T>>()],
  ]);

type List<T> = VariantFacade.Value<ReturnType<typeof List<T>>>;

const NumberList = List<number>();
const nil: List<number> = NumberList.make.nil();
const cons: List<number> = NumberList.make.cons({ head: 1, tail: nil });
void cons;

const remoteKey: unique symbol = Symbol("Remote");
const Remote = <T>() =>
  define(remoteKey, [
    ["idle", unit],
    ["success", payload<T>()],
    ["failure", payload<Error>()],
  ]);

type Remote<T> = VariantFacade.Value<ReturnType<typeof Remote<T>>>;
type RemoteSuccess<T> = VariantFacade.Case<Remote<T>, "success">;
type _GenericCasePayload = Expect<Equal<RemoteSuccess<number>["value"], number>>;
const RemoteNumber = Remote<number>();
const remoteNumber: Remote<number> = RemoteNumber.make.success(42);
const remoteSuccess: RemoteSuccess<number> = RemoteNumber.make.success(42);
void remoteNumber;
void remoteSuccess;

declare const broadSymbol: symbol;
// @ts-expect-error declaration-owned family tokens require one unique symbol
define(broadSymbol, [["ready", unit]]);

// @ts-expect-error local family declarations do not accept shared string contracts
define("example.variant/Broad@1", [["ready", unit]]);

declare const broadContract: string;
// @ts-expect-error shared family contracts require one literal string
shared(broadContract, [["ready", unit]]);

declare const contractUnion: "A" | "B";
// @ts-expect-error one shared family declaration cannot vary between contracts
shared(contractUnion, [["ready", unit]]);

declare const contractPattern: `variant:${string}`;
// @ts-expect-error a pattern is not one shared family contract
shared(contractPattern, [["ready", unit]]);

// @ts-expect-error shared families do not accept symbol tokens
shared(messageKey, [["ready", unit]]);

declare const broadCases: readonly (readonly [string, typeof unit])[];
// @ts-expect-error a broad-length declaration is not one finite closed case universe
define(messageKey, broadCases);

declare const patternedName: `event:${string}`;
// @ts-expect-error a template-pattern name is not one concrete runtime case
define(messageKey, [[patternedName, unit]]);

declare const optionalCases: readonly [(readonly ["ready", typeof unit])?];
// @ts-expect-error optional tuple positions do not declare one exact runtime case list
define(messageKey, optionalCases);

const stringPayloadSpec = payload<string>();
declare const mixedCaseKind: typeof unit | typeof stringPayloadSpec;
// @ts-expect-error one case cannot vary between unit and payload runtime kinds
define(messageKey, [["value", mixedCaseKind]]);

declare const unionCaseList:
  | readonly [readonly ["left", typeof unit]]
  | readonly [readonly ["right", typeof unit]];
// @ts-expect-error a union of declaration lists is not one exact case snapshot
define(messageKey, unionCaseList);

const numberPayloadSpec = payload<number>();
declare const payloadKindUnion: typeof stringPayloadSpec | typeof numberPayloadSpec;
const PayloadKindUnion = define(messageKey, [["value", payloadKindUnion]]);
PayloadKindUnion.make.value("text");
PayloadKindUnion.make.value(1);

// @ts-expect-error duplicate runtime case names are not one closed family
define(messageKey, [
  ["same", unit],
  ["same", payload<string>()],
]);

const DistantUnique = define(messageKey, [
  ["distant0", unit],
  ["distant1", unit],
  ["distant2", unit],
  ["distant3", unit],
  ["distant4", unit],
  ["distant5", unit],
  ["distant6", unit],
  ["distant7", unit],
  ["distant8", unit],
  ["distant9", unit],
  ["distant10", unit],
  ["distant11", unit],
  ["distant12", unit],
  ["distant13", unit],
  ["distant14", unit],
  ["distant15", unit],
  ["distant16", unit],
  ["distant17", unit],
  ["distant18", unit],
  ["distant19", unit],
  ["distant20", unit],
]);
void DistantUnique;

// @ts-expect-error a duplicate pair far into the tuple is rejected
define(messageKey, [
  ["distant0", unit],
  ["distant1", unit],
  ["distant2", unit],
  ["distant3", unit],
  ["distant4", unit],
  ["distant5", unit],
  ["distant6", unit],
  ["distant7", unit],
  ["distant8", unit],
  ["distant9", unit],
  ["distant", unit],
  ["distant11", unit],
  ["distant12", unit],
  ["distant13", unit],
  ["distant14", unit],
  ["distant15", unit],
  ["distant16", unit],
  ["distant17", unit],
  ["distant18", unit],
  ["distant19", unit],
  ["distant", unit],
]);

// @ts-expect-error numeric case names are outside the string case grammar
define(messageKey, [[1, unit]]);

const symbolCase: unique symbol = Symbol("case");
// @ts-expect-error symbol case names are outside the string case grammar
define(messageKey, [[symbolCase, unit]]);

const fullCaseList = [
  ["a", unit],
  ["b", payload<string>()],
] as const;
// @ts-expect-error tuple length prevents hidden runtime cases through width subtyping
const narrowedCaseList: readonly [(typeof fullCaseList)[0]] = fullCaseList;
void narrowedCaseList;

const mutableCaseEntry: ["a", typeof unit] = ["a", unit];
// @ts-expect-error mutable case pairs can be widened and changed before definition
define(messageKey, [mutableCaseEntry]);

const mutableCaseList: [readonly ["a", typeof unit]] = [["a", unit]];
// @ts-expect-error mutable outer tuples can be widened and changed before definition
define(messageKey, mutableCaseList);

const hostileNamesKey: unique symbol = Symbol("HostileNames");
const HostileNames = define(hostileNamesKey, [
  ["__proto__", unit],
  ["constructor", unit],
  ["make", unit],
  ["match", unit],
  ["", unit],
  ["0", unit],
]);
const hostileConstructor = HostileNames.make.constructor();
const hostileMake = HostileNames.make.make();
const hostileMatch = HostileNames.make.match();
void hostileConstructor;
void hostileMake;
void hostileMatch;

// @ts-expect-error duplicate hostile case names are rejected
define(hostileNamesKey, [
  ["__proto__", unit],
  ["__proto__", payload<string>()],
]);
// @ts-expect-error duplicate empty-string case names are rejected
define(hostileNamesKey, [
  ["", unit],
  ["", unit],
]);
// @ts-expect-error duplicate numeric-string case names are rejected
define(hostileNamesKey, [
  ["0", unit],
  ["0", unit],
]);

const rootMessageKey: unique symbol = Symbol("RootMessage");
const rootMessage = RootVariant.define(rootMessageKey, [
  ["value", RootVariant.payload<number>()],
  ["empty", RootVariant.unit],
]);
type RootFacadeMessage = RootVariant.Value<typeof rootMessage>;
const rootFacadeValue: RootFacadeMessage = rootMessage.make.value(1);
void rootFacadeValue;

const facadeMessageKey: unique symbol = Symbol("FacadeMessage");
const facadeMessage = VariantFacade.define(facadeMessageKey, [
  ["value", VariantFacade.payload<number>()],
  ["empty", VariantFacade.unit],
]);
type FacadeMessage = VariantFacade.Value<typeof facadeMessage>;
const facadeValue: FacadeMessage = facadeMessage.make.value(1);
void facadeValue;

const overloadedCaseKey: unique symbol = Symbol("OverloadedCase");
const OverloadedCase = define(overloadedCaseKey, [["value", payload<number>()]]);

function overloadedCaseHandler(value: number): number;
function overloadedCaseHandler(value: string): string;
function overloadedCaseHandler(value: number | string): number | string {
  return value;
}

const overloadedMatch = OverloadedCase.match(OverloadedCase.make.value(1), {
  value: overloadedCaseHandler,
});
type _OverloadedMatchResultIsConservative = Expect<
  Equal<typeof overloadedMatch, number | string>
>;

const projectionKey: unique symbol = Symbol("Projection");
const Projection = VariantFacade.define(projectionKey, [
  ["none", VariantFacade.unit],
  ["some", VariantFacade.payload<number>()],
]);
type _projectedTags = Expect<
  Equal<(typeof Projection.tags.values)[number], "none" | "some">
>;
const emptyProjection = VariantFacade.define(projectionKey, []);
type _emptyTags = Expect<Equal<typeof emptyProjection.tags.values, readonly []>>;
declare const storedTag: string;
if (Projection.tags.has(storedTag)) {
  const tag: "none" | "some" = storedTag;
  void tag;
}
// @ts-expect-error tags are readonly
Projection.tags.values.push("none");

const Structural = VariantFacade.structural([
  ["empty", VariantFacade.unit],
  ["loaded", VariantFacade.payload<number>()],
]);
type StructuralValue = VariantFacade.Value<typeof Structural>;
type _structuralShape = Expect<
  Equal<
    StructuralValue,
    Readonly<{ tag: "empty" }> | Readonly<{ tag: "loaded"; value: number }>
  >
>;
const literal: StructuralValue = { tag: "loaded", value: 1 };
const structuralResult = Structural.match(literal, {
  empty: () => "none",
  loaded: (value) => value.toFixed(),
});
const nominalKey: unique symbol = Symbol("Nominal");
const Nominal = VariantFacade.define(nominalKey, [
  ["empty", VariantFacade.unit],
  ["loaded", VariantFacade.payload<number>()],
]);
// @ts-expect-error a structurally compatible value cannot acquire a local nominal family
Nominal.match(literal, { empty: () => 0, loaded: (value) => value });
const projected: StructuralValue = Nominal.make.loaded(1);
// @ts-expect-error the structural family's cases are still closed and correlated
const badStructural: StructuralValue = { tag: "loaded", value: "wrong" };
// @ts-expect-error match is still total
Structural.match(literal, { loaded: (value) => value });
// @ts-expect-error duplicate structural case names are invalid
VariantFacade.structural([
  ["x", VariantFacade.unit],
  ["x", VariantFacade.unit],
]);
void structuralResult;
void projected;
void badStructural;

declare const alternativeName: "a" | "b";
declare const alternativeEntry:
  | readonly ["a", typeof unit]
  | readonly ["b", typeof unit];
// @ts-expect-error only one case exists at runtime, not both alternative names
define(messageKey, [[alternativeName, unit]]);
// @ts-expect-error the same exactness rule applies to named shared families
shared("test/Alternative@1", [[alternativeName, unit]]);
// @ts-expect-error structural values do not relax declaration exactness
VariantFacade.structural([[alternativeName, unit]]);
// @ts-expect-error one position cannot declare alternative case names
VariantFacade.structural([alternativeEntry]);
declare const alternativeSpec: typeof unit | ReturnType<typeof payload<number>>;
// @ts-expect-error the runtime kind cannot be both unit and payload
VariantFacade.structural([["same", alternativeSpec]]);
// A union in a payload type is data, not an alternative declaration.
const UnionPayload = VariantFacade.structural([["value", payload<string | number>()]]);
UnionPayload.make.value(1);
UnionPayload.make.value("x");

declare enum AlternativeNameEnum {
  A = "a",
}
// @ts-expect-error enum names have a static nominal distinction absent from runtime names
VariantFacade.structural([[AlternativeNameEnum.A, unit]]);
const Single = VariantFacade.structural([["a", unit]]);
declare const alternateExtraHandlers:
  | { a: () => number; extraA: () => string }
  | { a: () => number; extraB: () => string };
// @ts-expect-error neither handler alternative has exactly the declared keys
Single.match(Single.make.a(), alternateExtraHandlers);

const ObjectNames = VariantFacade.structural([
  ["toString", unit],
  ["valueOf", unit],
  ["hasOwnProperty", payload<string>()],
]);
// @ts-expect-error implicit Object methods are not explicit case handlers
ObjectNames.match(ObjectNames.make.toString(), {});
// @ts-expect-error a subset cannot eliminate the entire coproduct
ObjectNames.match(ObjectNames.make.valueOf(), { toString: () => 1, valueOf: () => 2 });
declare const alternativeObjectHandlers:
  | {
      toString: () => number;
      valueOf: () => number;
      hasOwnProperty: (key: string) => number;
    }
  | { toString: () => number; valueOf: () => number };
// @ts-expect-error every possible handler shape must include all case names
ObjectNames.match(ObjectNames.make.toString(), alternativeObjectHandlers);
const constructObjectCase = ObjectNames.make.hasOwnProperty;
const handledObjectName = ObjectNames.match(constructObjectCase("x"), {
  toString: () => 1,
  valueOf: () => 2,
  hasOwnProperty: (key) => key.length,
});
const ordinaryString: string = VariantFacade.structural([
  ["ready", unit],
]).make.toString();
void handledObjectName;
void ordinaryString;

// never collapses cleanly through Variant gate types
declare const neverVariantInput: never;
const neverLocalVariant = define(neverVariantInput, [["a", unit]]);
type _NeverLocalVariant = Expect<
  IsNever<VariantFacade.Value<typeof neverLocalVariant>>
>;
const neverSharedVariant = shared(neverVariantInput, [["a", unit]]);
type _NeverSharedVariant = Expect<
  IsNever<VariantFacade.Value<typeof neverSharedVariant>>
>;
const neverCasesVariant = define(messageKey, neverVariantInput);
type _NeverCasesVariant = Expect<
  IsNever<VariantFacade.Value<typeof neverCasesVariant>>
>;
const neverStructuralVariant = VariantFacade.structural(neverVariantInput);
type _NeverStructuralVariant = Expect<
  IsNever<VariantFacade.Value<typeof neverStructuralVariant>>
>;
const neverSpecEntry: readonly [readonly ["broken", never]] = [
  ["broken", neverVariantInput],
];
// @ts-expect-error never case spec is rejected as an invalid case entry
define(messageKey, neverSpecEntry);
const neverNameEntry: readonly [readonly [never, typeof unit]] = [
  [neverVariantInput, unit],
];
// @ts-expect-error never case name is rejected as an invalid case entry
define(messageKey, neverNameEntry);

type _AnyFamilyRejectedByVariant = Expect<IsNever<VariantFacade.Value<Untyped>>>;
type _AnyValueRejectedByVariantCase = Expect<
  IsNever<VariantFacade.Case<Untyped, "quit">>
>;
type _AnyNameSelectsEveryCase = Expect<
  Equal<VariantFacade.Case<Message, Untyped>, Message>
>;

declare const anyCaseSpec: Untyped;
// @ts-expect-error any case spec is rejected rather than collapsing into a broken union
define(messageKey, [["broken", anyCaseSpec]]);

declare const openCases: readonly (readonly ["a", typeof VariantFacade.unit])[];
// @ts-expect-error an open length does not define one closed family
VariantFacade.structural(openCases);

// Constructors form exactly the declared case.
const PayloadShapes = VariantFacade.structural([
  ["failed", payload<Readonly<{ id: string; reason?: string }>>()],
  ["list", payload<string[]>()],
]);
// @ts-expect-error a misspelled payload key is reported
PayloadShapes.make.failed({ id: "1", reson: "x" });
PayloadShapes.make.list([]).value.push("a");
type _ConstructorCase = Expect<
  Equal<
    ReturnType<typeof PayloadShapes.make.list>,
    VariantFacade.Case<VariantFacade.Value<typeof PayloadShapes>, "list">
  >
>;

const decoratedCases = Object.assign([["a", unit]] as const, { meta: 1 });
// @ts-expect-error extra properties hide the exact case positions
VariantFacade.structural(decoratedCases);

// A case named like an Object member still needs a listed handler.
const ObjectNamed = VariantFacade.structural([
  ["toString", unit],
  ["ready", unit],
]);
// @ts-expect-error the inherited toString is not a handler
ObjectNamed.match(ObjectNamed.make.ready(), { ready: () => 1 });
const objectNamed = ObjectNamed.match(ObjectNamed.make.ready(), {
  toString: () => "named" as const,
  ready: () => 1 as const,
});
type _ObjectNamed = Expect<Equal<typeof objectNamed, "named" | 1>>;

const anyHandler = JSON.parse("0");
// @ts-expect-error an any handler does not declare its key
Single.match(Single.make.a(), { a: () => 1, other: anyHandler });

declare const alternativeHandlers: { a: () => number } | { a: () => string };
// @ts-expect-error a union of handler objects is not one exact handler object
Single.match(Single.make.a(), alternativeHandlers);

// A generic family is one declaration per type argument.
const makeLoadable = <T>() =>
  VariantFacade.structural([
    ["idle", unit],
    ["success", payload<T>()],
  ]);
type Loadable<T> = VariantFacade.Value<ReturnType<typeof makeLoadable<T>>>;
export const loadLoadable = async <T>(loadable: Loadable<T>) =>
  await makeLoadable<T>().match(loadable, {
    idle: async () => null,
    success: async (value) => value,
  });
const loaded = loadLoadable(makeLoadable<number>().make.success(1));
type _Loaded = Expect<Equal<Awaited<typeof loaded>, number | null>>;
export const narrowLoadable = <T>(loadable: Loadable<T>): Exclude<T, null> | 0 =>
  makeLoadable<T>().match(loadable, {
    idle: () => 0 as const,
    success: (value) => value as Exclude<T, null>,
  });

// An untyped handler makes the result unknown unless the caller states a type.
const Pair = VariantFacade.structural([
  ["a", payload<number>()],
  ["b", unit],
]);
declare const pair: VariantFacade.Value<typeof Pair>;
const partlyUntyped = Pair.match(pair, { a: anyHandler, b: () => "x" });
type _PartlyUntyped = Expect<Equal<typeof partlyUntyped, unknown>>;
const fullyUntyped = Pair.match(pair, anyHandler);
type _FullyUntyped = Expect<Equal<typeof fullyUntyped, unknown>>;
export const expectedFromUntyped: string = Pair.match(pair, {
  a: anyHandler,
  b: () => "x",
});

// A detached match stays tied to its declaration: a unit case accepts the values of a
// payload case, and would run that case's handler without its payload.
const UnitCase = VariantFacade.structural([["a", unit]]);
const TextCase = VariantFacade.structural([["a", payload<string>()]]);
const WideCase = VariantFacade.structural([["a", payload<string | number>()]]);
const narrowerMatch: typeof TextCase.match = WideCase.match;
void narrowerMatch;
// @ts-expect-error a unit case cannot stand for a payload case
const detachedMatch: typeof TextCase.match = UnitCase.match;
void detachedMatch;
declare const eitherCase: boolean;
const eitherMatch = eitherCase ? UnitCase.match : TextCase.match;
// @ts-expect-error the handler of a payload case needs its payload
eitherMatch(TextCase.make.a("s"), { a: (value: string) => value.length });

// A case stays usable while its name is a type parameter.
export const selectCase = <Name extends Message["tag"]>(
  message: Extract<Message, { readonly tag: Name }>,
): VariantFacade.Case<Message, Name> => message;
export const filterCases = <Name extends Message["tag"]>(
  messages: readonly Message[],
  name: Name,
) =>
  messages.filter(
    (message): message is VariantFacade.Case<Message, Name> => message.tag === name,
  );

// A generic function passed by name in generic code is resolved at the call.
const loadable = <T>() =>
  VariantFacade.structural([
    ["loaded", VariantFacade.payload<T>()],
    ["idle", VariantFacade.unit],
  ]);
declare const box: <X>(value: X) => { readonly boxed: X };
const readLoadable = <T extends string>(
  value: VariantFacade.Value<ReturnType<typeof loadable<T>>>,
) => loadable<T>().match(value, { loaded: box, idle: () => null });
const loadedText = readLoadable<"a">(loadable<"a">().make.loaded("a"));
type _LoadedText = Expect<Equal<typeof loadedText, { readonly boxed: "a" } | null>>;

// A handler may return a generic call that only its return type decides.
type Entry = { readonly name: string };
declare const findEntry: <E extends Entry = Entry>(id: string) => E | null;
declare const entryOf: (id: string) => OptionFacade<Entry>;
declare const fallbackEntry: Entry;
const Lookup = VariantFacade.structural([
  ["byName", payload<string>()],
  ["first", unit],
]);
declare const lookup: VariantFacade.Value<typeof Lookup>;
const foundEntry = Lookup.match(lookup, {
  byName: (id) => findEntry(id),
  first: () => findEntry("first"),
});
type _FoundEntry = Expect<Equal<typeof foundEntry, Entry | null>>;
const nestedEntry = Lookup.match(lookup, {
  byName: (id) =>
    OptionFacade.unwrapOr(
      OptionFacade.andThen(OptionFacade.some(id), entryOf),
      fallbackEntry,
    ),
  first: () => null,
});
type _NestedEntry = Expect<Equal<typeof nestedEntry, Entry | null>>;
// @ts-expect-error -- the lookup may find an entry
export const neverEntry: null = Lookup.match(lookup, {
  byName: () => findEntry("name"),
  first: () => null,
});

// The expected type reaches such a call, and a handler of type any still decides nothing.
type NamedEntry = Entry & { readonly alias: string };
declare const parseEntry: <T extends object>(source: string) => T;
declare const untyped: ReturnType<typeof JSON.parse>;
export const parsedEntry: NamedEntry | null = Lookup.match(lookup, {
  byName: (id) => findEntry(id),
  first: () => parseEntry("first"),
});
const untypedEntry = Lookup.match(lookup, { byName: untyped, first: () => 1 });
type _UntypedEntry = Expect<Equal<typeof untypedEntry, unknown>>;
const describedEntry = Lookup.match(lookup, {
  byName: (id) => ({
    id,
    toString() {
      return this.id;
    },
  }),
  first: () => null,
});
type _DescribedEntry = Expect<
  Equal<typeof describedEntry, { id: string; toString(): string } | null>
>;
