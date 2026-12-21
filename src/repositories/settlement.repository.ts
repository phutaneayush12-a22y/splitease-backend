import type { ClientSession } from "mongoose";
import { Settlement } from "../models/settlement.model.js";

export const settlementRepository = {
  create: (groupId: string, fromUserId: string, toUserId: string, amount: number, session: ClientSession) =>
    new Settlement({ groupId, fromUserId, toUserId, amount }).save({ session }),
  ledger: (groupId: string, session: ClientSession) =>
    Settlement.find({ groupId }).session(session).lean().exec(),
  async list(groupId: string, page: number, limit: number) {
    const filter = { groupId };
    const [items, total] = await Promise.all([
      Settlement.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean().exec(),
      Settlement.countDocuments(filter).exec(),
    ]);
    return { items, total };
  },
};
