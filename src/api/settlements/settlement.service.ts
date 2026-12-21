import { settlementRepository } from "../../repositories/settlement.repository.js";
import { ApiError } from "../../utils/api-error.js";
import { paginated } from "../../utils/response.js";
import { readBalances } from "../balances/balance.service.js";
import { getMemberGroup, writeLedger } from "../groups/group.service.js";

type SettlementRecord = Awaited<ReturnType<typeof settlementRepository.ledger>>[number];

function publicSettlement(settlement: SettlementRecord) {
  return {
    id: settlement._id.toString(),
    groupId: settlement.groupId.toString(),
    fromUserId: settlement.fromUserId.toString(),
    toUserId: settlement.toUserId.toString(),
    amount: settlement.amount,
    createdAt: settlement.createdAt,
  };
}

export function recordSettlement(groupId: string, fromUserId: string, toUserId: string, amount: number) {
  if (fromUserId === toUserId) throw new ApiError(400, "You cannot repay yourself.");

  return writeLedger(groupId, fromUserId, async (group, session) => {
    if (!group.members.some(member => member.toString() === toUserId)) {
      throw new ApiError(400, "The recipient must be a group member.");
    }
    const balances = await readBalances(group, session);
    const payer = balances.find(balance => balance.userId === fromUserId)!;
    const recipient = balances.find(balance => balance.userId === toUserId)!;
    if (payer.net >= 0n || recipient.net <= 0n) {
      throw new ApiError(409, "Repayment requires a debtor and a creditor.");
    }
    if (BigInt(amount) > -payer.net || BigInt(amount) > recipient.net) {
      throw new ApiError(409, "Repayment exceeds the current debt or credit.");
    }
    const settlement = await settlementRepository.create(groupId, fromUserId, toUserId, amount, session);
    return publicSettlement(settlement);
  });
}

export async function listSettlements(groupId: string, userId: string, page: number, limit: number) {
  await getMemberGroup(groupId, userId);
  const { items, total } = await settlementRepository.list(groupId, page, limit);
  return paginated(items.map(publicSettlement), total, page, limit);
}
