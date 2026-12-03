import assert from "node:assert/strict";
import test from "node:test";
import { areOptionSetsEqual } from "./array";

test("areOptionSetsEqual ignores order", () => {
  assert.equal(areOptionSetsEqual(["a", "b"], ["b", "a"]), true);
});

test("areOptionSetsEqual rejects different lengths", () => {
  assert.equal(areOptionSetsEqual(["a"], ["a", "b"]), false);
});

test("areOptionSetsEqual counts repetitions", () => {
  assert.equal(areOptionSetsEqual(["a", "a"], ["a", "b"]), false);
  assert.equal(areOptionSetsEqual(["a", "b"], ["a", "a"]), false);
  assert.equal(areOptionSetsEqual(["a", "a", "b"], ["a", "b", "a"]), true);
});

test("areOptionSetsEqual treats two empty lists as equal", () => {
  assert.equal(areOptionSetsEqual([], []), true);
});
