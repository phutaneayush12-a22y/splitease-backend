import type { ClientSession } from "mongoose";
import { Types } from "mongoose";
import { Expense } from "../models/expense.model.js";
import type { SPLIT_TYPES } from "../constants/expense.constants.js";

export interface ExpenseInput {
  description: string;
  amount: number;
  paidBy: string;
  date: Date;
  splitType: typeof SPLIT_TYPES[number];
  shares: { userId: string; amount: number }[];
}

function expenseFields(data: ExpenseInput) {
  return {
    ...data,
    paidBy: new Types.ObjectId(data.paidBy),
    shares: data.shares.map(({ userId, amount }) => ({ userId: new Types.ObjectId(userId), amount })),
  };
}

export const expenseRepository = {
  create(groupId: string, createdBy: string, data: ExpenseInput, session: ClientSession) {
    return new Expense({ groupId, createdBy, ...expenseFields(data) }).save({ session });
  },
  find: (groupId: string, id: string, session: ClientSession) =>
    Expense.findOne({ _id: id, groupId }).session(session).lean().exec(),
  update: (groupId: string, id: string, data: ExpenseInput, session: ClientSession) =>
    Expense.findOneAndUpdate({ _id: id, groupId }, expenseFields(data), {
      session, returnDocument: "after", runValidators: true,
    }).lean().exec(),
  remove: (groupId: string, id: string, session: ClientSession) =>
    Expense.deleteOne({ _id: id, groupId }).session(session).exec(),
  ledger: (groupId: string, session: ClientSession) =>
    Expense.find({ groupId }).session(session).lean().exec(),
  async list(groupId: string, page: number, limit: number, search?: string, splitType?: ExpenseInput["splitType"]) {
    const filter = {
      groupId,
      ...(search && { description: new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }),
      ...(splitType && { splitType }),
    };
    const [items, total] = await Promise.all([
      Expense.find(filter).sort({ date: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean().exec(),
      Expense.countDocuments(filter).exec(),
    ]);
    return { items, total };
  },
};
