import assert from "node:assert/strict";
import test from "node:test";
import { calculateBalances, safePaise, suggestSettlements } from "../dist/utils/balance-calculation.js";

test("balance calculation includes inactive members and applies repayments in the correct direction", () => {
  const balances = calculateBalances(["a", "b", "c"], [
    { paidBy: "a", amount: 101, shares: [{ userId: "a", amount: 51 }, { userId: "b", amount: 50 }] },
  ], [{ fromUserId: "b", toUserId: "a", amount: 30 }]);
  assert.deepEqual(balances, [
    { userId: "a", paid: 101n, owed: 51n, sent: 0n, received: 30n, net: 20n },
    { userId: "b", paid: 0n, owed: 50n, sent: 30n, received: 0n, net: -20n },
    { userId: "c", paid: 0n, owed: 0n, sent: 0n, received: 0n, net: 0n },
  ]);
});

test("suggestions deterministically clear a ledger with multiple debtors and creditors", () => {
  const balances = [
    { userId: "b", net: -40n }, { userId: "a", net: -40n },
    { userId: "d", net: 50n }, { userId: "c", net: 30n }, { userId: "e", net: 0n },
  ];
  const suggestions = suggestSettlements(balances);
  assert.deepEqual(suggestions, [
    { fromUserId: "a", toUserId: "d", amount: 40 },
    { fromUserId: "b", toUserId: "d", amount: 10 },
    { fromUserId: "b", toUserId: "c", amount: 30 },
  ]);
  assert.deepEqual(suggestSettlements([...balances].reverse()), suggestions);

  const net = new Map(balances.map(({ userId, net }) => [userId, net]));
  for (const { fromUserId, toUserId, amount } of suggestions) {
    net.set(fromUserId, net.get(fromUserId) + BigInt(amount));
    net.set(toUserId, net.get(toUserId) - BigInt(amount));
  }
  assert.ok([...net.values()].every(value => value === 0n));
});

test("a settled ledger yields no repayment suggestions", () => {
  assert.deepEqual(suggestSettlements([{ userId: "a", net: 0n }]), []);
});

test("ledger arithmetic is exact past the safe JSON range and reports overflow on conversion", () => {
  const entry = { paidBy: "a", amount: Number.MAX_SAFE_INTEGER, shares: [
    { userId: "b", amount: Number.MAX_SAFE_INTEGER },
  ] };
  const [creditor, debtor] = calculateBalances(["a", "b"], [entry, entry], []);
  assert.equal(creditor.net, 2n * BigInt(Number.MAX_SAFE_INTEGER));
  assert.equal(debtor.net, -creditor.net);
  assert.equal(safePaise(BigInt(Number.MAX_SAFE_INTEGER)), Number.MAX_SAFE_INTEGER);
  assert.throws(() => safePaise(creditor.net), /supported paise range/);
  assert.throws(() => safePaise(debtor.net), /supported paise range/);
});

test("ledger rejects entries for a nonmember and an unbalanced suggestion input", () => {
  assert.throws(() => calculateBalances(["a"], [], [
    { fromUserId: "b", toUserId: "a", amount: 10 },
  ]), /nonmember/);
  assert.throws(() => suggestSettlements([{ userId: "a", net: 1n }]), /does not balance/);
});
