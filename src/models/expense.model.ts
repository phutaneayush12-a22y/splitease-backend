import { model, Schema } from "mongoose";
import { MAX_AMOUNT_PAISE, SPLIT_TYPES } from "../constants/expense.constants.js";

const shareSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  amount: { type: Number, required: true, min: 0, max: MAX_AMOUNT_PAISE, validate: Number.isSafeInteger },
}, { _id: false });

const expenseSchema = new Schema({
  groupId: { type: Schema.Types.ObjectId, ref: "Group", required: true },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  paidBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  description: { type: String, required: true, trim: true, maxlength: 500 },
  amount: { type: Number, required: true, min: 1, max: MAX_AMOUNT_PAISE, validate: Number.isSafeInteger },
  date: { type: Date, required: true },
  splitType: { type: String, required: true, enum: SPLIT_TYPES },
  shares: { type: [shareSchema], required: true, validate: (shares: unknown[]) => shares.length > 0 },
}, { timestamps: true });

expenseSchema.index({ groupId: 1, date: -1, _id: -1 });

export const Expense = model("Expense", expenseSchema);
