import type { ExpenseInput } from "../repositories/expense.repository.js";
import { ApiError } from "./api-error.js";

type Share = ExpenseInput["shares"][number];

export function calculateShares(
  amount: number,
  splitType: ExpenseInput["splitType"],
  participants: string[],
  shares?: Share[],
): Share[] {
  const participantSet = new Set(participants);
  if (participantSet.size !== participants.length) {
    throw new ApiError(400, "Each participant can appear only once.");
  }

  if (splitType === "equal") {
    if (shares !== undefined) throw new ApiError(400, "Equal splits calculate their own shares.");
    const total = BigInt(amount);
    const count = BigInt(participants.length);
    const base = Number(total / count);
    const remainder = Number(total % count);
    return participants.map((userId, index) => ({ userId, amount: base + Number(index < remainder) }));
  }

  if (!shares || shares.length !== participants.length) {
    throw new ApiError(400, "Provide one custom share per participant.");
  }

  const amounts = new Map(shares.map(share => [share.userId, share.amount]));
  if (amounts.size !== participants.length || participants.some(id => !amounts.has(id))) {
    throw new ApiError(400, "Custom shares must match the participants.");
  }
  const total = shares.reduce((sum, share) => sum + BigInt(share.amount), 0n);
  if (total !== BigInt(amount)) throw new ApiError(400, "Custom shares must sum to the expense amount.");
  return participants.map(userId => ({ userId, amount: amounts.get(userId)! }));
}
