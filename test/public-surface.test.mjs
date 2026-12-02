import assert from "node:assert/strict";
import test from "node:test";
import { evidence } from "../dist/evidence.js";
import { identity } from "../dist/identity.js";
import {
  Option as RootOption,
  Protocol as RootProtocol,
  Result as RootResult,
  Validation as RootValidation,
  Variant as RootVariant,
  Vocabulary as RootVocabulary,
  evidence as rootEvidence,
  identity as rootIdentity,
} from "../dist/index.js";
import { Option } from "../dist/option.js";
import { Protocol } from "../dist/protocol.js";
import { Result } from "../dist/result/index.js";
import { Validation } from "../dist/validation.js";
import { Variant } from "../dist/variant.js";
import { Vocabulary } from "../dist/vocabulary.js";

const facades = [
  [rootEvidence, evidence],
  [rootIdentity, identity],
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
  assert.equal(Object.isFrozen(identity.shared), true);
  assert.equal(Object.isFrozen(evidence.shared), true);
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
