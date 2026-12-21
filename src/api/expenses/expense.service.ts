import type { ClientSession } from "mongoose";
import { expenseRepository } from "../../repositories/expense.repository.js";
import type { ExpenseInput } from "../../repositories/expense.repository.js";
import { ApiError } from "../../utils/api-error.js";
import { calculateShares } from "../../utils/expense-split.js";
import { paginated } from "../../utils/response.js";
import type { ExpenseBody, ExpensePatch } from "../../validators/expense.validator.js";
import { getMemberGroup, writeLedger } from "../groups/group.service.js";
import type { GroupRecord } from "../groups/group.service.js";

type ExpenseRecord = NonNullable<Awaited<ReturnType<typeof expenseRepository.find>>>;
type ExpenseFields = Omit<ExpenseInput, "shares"> & { participants: string[]; shares?: ExpenseInput["shares"] };

function publicExpense(expense: ExpenseRecord) {
  return {
    id: expense._id.toString(),
    groupId: expense.groupId.toString(),
    createdBy: expense.createdBy.toString(),
    paidBy: expense.paidBy.toString(),
    description: expense.description,
    amount: expense.amount,
    date: expense.date,
    splitType: expense.splitType,
    participants: expense.shares.map(share => share.userId.toString()),
    shares: expense.shares.map(share => ({ userId: share.userId.toString(), amount: share.amount })),
    createdAt: expense.createdAt,
    updatedAt: expense.updatedAt,
  };
}

function prepareExpense(group: GroupRecord, input: ExpenseFields): ExpenseInput {
  const { participants, shares, ...fields } = input;
  const members = new Set(group.members.map(member => member.toString()));
  if (!members.has(fields.paidBy) || participants.some(id => !members.has(id))) {
    throw new ApiError(400, "Payer and participants must be group members.");
  }

  return { ...fields, shares: calculateShares(fields.amount, fields.splitType, participants, shares) };
}

export function createExpense(groupId: string, userId: string, input: ExpenseBody) {
  return writeLedger(groupId, userId, async (group, session) => {
    const expense = await expenseRepository.create(groupId, userId, prepareExpense(group, input), session);
    return publicExpense(expense);
  });
}

export async function listExpenses(
  groupId: string, userId: string, page: number, limit: number, search?: string,
  splitType?: ExpenseInput["splitType"],
) {
  await getMemberGroup(groupId, userId);
  const { items, total } = await expenseRepository.list(groupId, page, limit, search, splitType);
  return paginated(items.map(publicExpense), total, page, limit);
}

async function ownedExpense(groupId: string, expenseId: string, userId: string, session: ClientSession) {
  const expense = await expenseRepository.find(groupId, expenseId, session);
  if (!expense) throw new ApiError(404, "Expense not found.");
  if (expense.createdBy.toString() !== userId) {
    throw new ApiError(403, "Only the expense creator can change it.");
  }
  return expense;
}

export function updateExpense(groupId: string, expenseId: string, userId: string, patch: ExpensePatch) {
  return writeLedger(groupId, userId, async (group, session) => {
    const previous = publicExpense(await ownedExpense(groupId, expenseId, userId, session));
    const amount = patch.amount ?? previous.amount;
    const participants: string[] = patch.participants ?? previous.participants;
    const splitType = patch.splitType ?? previous.splitType;
    const previousParticipants = new Set(previous.participants);
    const sameParticipants = participants.length === previous.participants.length &&
      new Set(participants).size === previousParticipants.size &&
      participants.every(id => previousParticipants.has(id));
    const reuseShares = splitType === "custom" && previous.splitType === "custom" &&
      amount === previous.amount && sameParticipants;
    const data = prepareExpense(group, {
      amount, participants, splitType,
      description: patch.description ?? previous.description,
      paidBy: patch.paidBy ?? previous.paidBy,
      date: patch.date ?? previous.date,
      shares: patch.shares ?? (reuseShares ? previous.shares : undefined),
    });
    const updated = await expenseRepository.update(groupId, expenseId, data, session);
    if (!updated) throw new ApiError(404, "Expense not found.");
    return publicExpense(updated);
  });
}

export function deleteExpense(groupId: string, expenseId: string, userId: string) {
  return writeLedger(groupId, userId, async (_group, session) => {
    await ownedExpense(groupId, expenseId, userId, session);
    await expenseRepository.remove(groupId, expenseId, session);
  });
}
