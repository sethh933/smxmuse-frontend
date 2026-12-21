import test from "node:test";
import assert from "node:assert/strict";
import { riderMetadata } from "../src/riderMetadata.js";
import { checkBudget } from "./deploymentBudget.mjs";

test("profile metadata uses existing disciplines and their own totals", () => {
  const profile = riderMetadata("Jett Lawrence", "", [
    { label: "Supercross", starts: 53, wins: 22 },
    { label: "Motocross", starts: 74, wins: 42 },
  ]);
  assert.equal(profile.title, "Jett Lawrence Stats – Supercross & Motocross");
  assert.match(profile.description, /22 wins in 53 starts.*42 wins in 74 starts/);
  assert.doesNotMatch(profile.description, /64 wins/);
});

test("no invented disciplines, totals or wins", () => {
  const single = riderMetadata("Test Rider", "", [
    { label: "Supercross", starts: 0, wins: 0 },
    { label: "Women's Motocross", starts: 1, wins: 1 },
  ]);
  assert.match(single.description, /1 win in 1 start\./);
  assert.doesNotMatch(single.title, /Supercross/);
  const empty = riderMetadata("Test Rider", "", null);
  assert.doesNotMatch(empty.description, /wins|starts|Supercross/);
  assert.notEqual(riderMetadata("Test Rider", "results").title, riderMetadata("Test Rider", "points").title);
});

test("reject excessive files, storage, accidental coverage increases and unknown stages", () => {
  checkBudget("full", 13000, 100000000);
  assert.throws(() => checkBudget("first", 13000, 100000000));
  assert.throws(() => checkBudget("full", 13501, 1));
  assert.throws(() => checkBudget("baseline", 2200, 200000001));
  assert.throws(() => checkBudget("other", 1, 1));
});
