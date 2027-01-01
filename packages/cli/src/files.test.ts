import assert from "node:assert/strict";
import { test } from "node:test";
import { parseEnv } from "node:util";
import { mergeEnv } from "./files";

test("changes one value and keeps everything else", () => {
  const before = "# my keys\nA=1\nB=two\n";
  assert.equal(mergeEnv(before, { A: "9" }), "# my keys\nA=9\nB=two\n");
  assert.equal(mergeEnv("A=1", { C: "3" }), "A=1\nC=3\n");
});

test("values with special characters survive", () => {
  assert.equal(parseEnv(mergeEnv("", { X: "My Shop <a@b.co> #1" })).X, "My Shop <a@b.co> #1");
  assert.throws(() => mergeEnv("", { X: "a\nINJECTED=1" }));
});
