import assert from "node:assert/strict";
import test from "node:test";
import { Evidence } from "../dist/evidence.js";
import { Identity } from "../dist/identity.js";
import {
  Option as RootOption,
  Protocol as RootProtocol,
  Result as RootResult,
  Validation as RootValidation,
  Variant as RootVariant,
  Vocabulary as RootVocabulary,
  Evidence as rootEvidence,
  Identity as rootIdentity,
} from "../dist/index.js";
import * as optionModule from "../dist/option.js";
import { Option } from "../dist/option.js";
import * as protocolModule from "../dist/protocol.js";
import { Protocol } from "../dist/protocol.js";
import * as resultModule from "../dist/result.js";
import { Result } from "../dist/result.js";
import * as validationModule from "../dist/validation.js";
import { Validation } from "../dist/validation.js";
import * as variantModule from "../dist/variant.js";
import { Variant } from "../dist/variant.js";
import * as vocabularyModule from "../dist/vocabulary.js";
import { Vocabulary } from "../dist/vocabulary.js";

const facades = [
  [rootEvidence, Evidence],
  [rootIdentity, Identity],
  [RootOption, Option],
  [RootProtocol, Protocol],
  [RootResult, Result],
  [RootValidation, Validation],
  [RootVariant, Variant],
  [RootVocabulary, Vocabulary],
];

test("root and focused entries expose the same frozen owner facades", () => {
  for (const [rootFacade, facade] of facades) {
    assert.strictEqual(rootFacade, facade);
    assert.equal(Object.isFrozen(facade), true);
  }
  assert.equal(Object.isFrozen(Identity.shared), true);
  assert.equal(Object.isFrozen(Evidence.shared), true);
});

test("each facade holds exactly the operations that its module exports", () => {
  for (const [name, exports] of Object.entries({
    Option: optionModule,
    Protocol: protocolModule,
    Result: resultModule,
    Validation: validationModule,
    Variant: variantModule,
    Vocabulary: vocabularyModule,
  })) {
    const { [name]: facade, ...operations } = exports;
    assert.deepEqual({ ...facade }, operations, name);
  }
});

test("owner operations cannot be replaced or extended through a facade", () => {
  const { map } = Option;
  assert.throws(() => {
    Option.map = () => undefined;
  }, TypeError);
  assert.throws(() => {
    Result.extra = () => undefined;
  }, TypeError);
  assert.strictEqual(Option.map, map);
  assert.equal(Object.hasOwn(Result, "extra"), false);
});
