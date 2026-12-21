import assert from "node:assert/strict";
import test from "node:test";
import { calculateShares } from "../dist/utils/expense-split.js";

test("equal split assigns remaining paise in participant order", () => {
  assert.deepEqual(calculateShares(100, "equal", ["c", "a", "b"]), [
    { userId: "c", amount: 34 },
    { userId: "a", amount: 33 },
    { userId: "b", amount: 33 },
  ]);
  assert.deepEqual(calculateShares(1, "equal", ["b", "a"]), [
    { userId: "b", amount: 1 },
    { userId: "a", amount: 0 },
  ]);
});

test("equal split preserves the largest safe integer amount", () => {
  const shares = calculateShares(Number.MAX_SAFE_INTEGER, "equal", ["a", "b", "c"]);
  assert.equal(shares.reduce((sum, share) => sum + BigInt(share.amount), 0n), BigInt(Number.MAX_SAFE_INTEGER));
  assert.ok(shares[0].amount - shares[2].amount <= 1);
});

test("custom split returns one share per participant in participant order", () => {
  assert.deepEqual(calculateShares(100, "custom", ["a", "b"], [
    { userId: "b", amount: 25 },
    { userId: "a", amount: 75 },
  ]), [
    { userId: "a", amount: 75 },
    { userId: "b", amount: 25 },
  ]);
});

test("split rejects duplicate participants and supplied shares on equal splits", () => {
  assert.throws(() => calculateShares(100, "equal", ["a", "a"]), /Each participant/);
  assert.throws(() => calculateShares(100, "equal", ["a"], [{ userId: "a", amount: 100 }]), /own shares/);
});

test("custom split rejects missing, repeated, foreign and mismatched shares", () => {
  assert.throws(() => calculateShares(100, "custom", ["a"]), /one custom share/);
  assert.throws(() => calculateShares(100, "custom", ["a", "b"], [
    { userId: "a", amount: 50 }, { userId: "a", amount: 50 },
  ]), /match the participants/);
  assert.throws(() => calculateShares(100, "custom", ["a", "b"], [
    { userId: "a", amount: 50 }, { userId: "c", amount: 50 },
  ]), /match the participants/);
  assert.throws(() => calculateShares(100, "custom", ["a", "b"], [
    { userId: "a", amount: 50 }, { userId: "b", amount: 49 },
  ]), /sum to the expense amount/);
});
