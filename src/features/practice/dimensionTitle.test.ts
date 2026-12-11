import assert from "node:assert/strict";
import test from "node:test";

import { dimensionTitle } from "./dimensionTitle";

test("matrix dimension titles never show the bank identifier (UI-17)", () => {
  assert.equal(dimensionTitle({ id: "auxiliary_space", label: "auxiliary_space" }), "Auxiliary space");
  assert.equal(dimensionTitle({ id: "time", label: "time" }), "Time");
  assert.equal(dimensionTitle({ id: "pair_count" }), "Pair count");
  assert.equal(dimensionTitle({ id: "time", label: "Time complexity" }), "Time complexity");
});
