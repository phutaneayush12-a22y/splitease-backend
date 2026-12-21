import mongoose from "mongoose";
import type { ClientSession } from "mongoose";
import { expenseRepository } from "../../repositories/expense.repository.js";
import { groupRepository } from "../../repositories/group.repository.js";
import { settlementRepository } from "../../repositories/settlement.repository.js";
import { calculateBalances, safePaise, suggestSettlements } from "../../utils/balance-calculation.js";
import { requireGroupMember } from "../groups/group.service.js";
import type { GroupRecord } from "../groups/group.service.js";

export async function readBalances(group: GroupRecord, session: ClientSession) {
  const groupId = group._id.toString();
  const expenses = await expenseRepository.ledger(groupId, session);
  const settlements = await settlementRepository.ledger(groupId, session);
  return calculateBalances(group.members.map(member => member.toString()), expenses, settlements);
}

export function getBalances(groupId: string, userId: string) {
  return mongoose.connection.transaction(async session => {
    const group = requireGroupMember(await groupRepository.findById(groupId, session), userId);
    const balances = await readBalances(group, session);
    return {
      groupId,
      balances: balances.map(({ userId, paid, owed, sent, received, net }) => ({
        userId,
        paid: safePaise(paid),
        owed: safePaise(owed),
        sent: safePaise(sent),
        received: safePaise(received),
        net: safePaise(net),
      })),
      suggestions: suggestSettlements(balances),
    };
  }, { readPreference: "primary", readConcern: { level: "snapshot" } });
}
