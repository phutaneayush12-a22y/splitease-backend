import { ApiError } from "./api-error.js";

type Id = { toString(): string };
type ExpenseEntry = { paidBy: Id; amount: number; shares: { userId: Id; amount: number }[] };
type SettlementEntry = { fromUserId: Id; toUserId: Id; amount: number };

export function calculateBalances(memberIds: string[], expenses: ExpenseEntry[], settlements: SettlementEntry[]) {
  const totals = new Map(memberIds.map(userId => [userId, { paid: 0n, owed: 0n, sent: 0n, received: 0n }]));

  function account(id: Id) {
    const balance = totals.get(id.toString());
    if (!balance) throw new Error("Ledger entry references a nonmember.");
    return balance;
  }

  for (const expense of expenses) {
    account(expense.paidBy).paid += BigInt(expense.amount);
    for (const share of expense.shares) {
      account(share.userId).owed += BigInt(share.amount);
    }
  }

  for (const settlement of settlements) {
    const amount = BigInt(settlement.amount);
    account(settlement.fromUserId).sent += amount;
    account(settlement.toUserId).received += amount;
  }

  return Array.from(totals, ([userId, totals]) => ({
    userId,
    ...totals,
    net: totals.paid - totals.owed + totals.sent - totals.received,
  }));
}

export function safePaise(amount: bigint): number {
  const value = Number(amount);
  if (!Number.isSafeInteger(value)) {
    throw new ApiError(409, "Ledger totals exceed the supported paise range.");
  }
  return value;
}

export function suggestSettlements(balances: { userId: string; net: bigint }[]) {
  function byAmount(a: { userId: string; amount: bigint }, b: { userId: string; amount: bigint }) {
    if (a.amount === b.amount) return a.userId.localeCompare(b.userId);
    return a.amount > b.amount ? -1 : 1;
  }
  const debtors = balances.filter(balance => balance.net < 0n)
    .map(({ userId, net }) => ({ userId, amount: -net })).sort(byAmount);
  const creditors = balances.filter(balance => balance.net > 0n)
    .map(({ userId, net }) => ({ userId, amount: net })).sort(byAmount);

  const suggestions: { fromUserId: string; toUserId: string; amount: number }[] = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const amount = debtor.amount < creditor.amount ? debtor.amount : creditor.amount;
    suggestions.push({ fromUserId: debtor.userId, toUserId: creditor.userId, amount: safePaise(amount) });

    debtor.amount -= amount;
    creditor.amount -= amount;
    if (debtor.amount === 0n) debtorIndex++;
    if (creditor.amount === 0n) creditorIndex++;
  }

  if (debtorIndex !== debtors.length || creditorIndex !== creditors.length) {
    throw new Error("Group ledger does not balance.");
  }
  return suggestions;
}
