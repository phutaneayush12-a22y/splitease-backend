import type { ClientSession } from "mongoose";
import { Types } from "mongoose";
import { Group } from "../models/group.model.js";

export const groupRepository = {
  create(name: string, description: string, userId: string) {
    const creator = new Types.ObjectId(userId);
    return Group.create({ name, description, createdBy: creator, members: [creator] });
  },
  findById: (id: string, session?: ClientSession) =>
    Group.findById(id).session(session ?? null).lean().exec(),
  listForMember: (userId: string) =>
    Group.find({ members: userId }).sort({ createdAt: -1, _id: -1 }).lean().exec(),
  addMember: (id: string, creatorId: string, memberId: string) =>
    Group.findOneAndUpdate(
      { _id: id, createdBy: creatorId, members: { $ne: memberId } },
      { $addToSet: { members: memberId } },
      { returnDocument: "after" },
    ).lean().exec(),
  lockLedger: (id: string, session: ClientSession) =>
    Group.findByIdAndUpdate(
      id,
      { $inc: { ledgerRevision: 1 } },
      { session, timestamps: false, returnDocument: "after" },
    ).lean().exec(),
};
