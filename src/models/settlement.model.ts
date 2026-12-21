import { model, Schema } from "mongoose";
import { MAX_AMOUNT_PAISE } from "../constants/expense.constants.js";

const settlementSchema = new Schema({
  groupId: { type: Schema.Types.ObjectId, ref: "Group", required: true },
  fromUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  toUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  amount: { type: Number, required: true, min: 1, max: MAX_AMOUNT_PAISE, validate: Number.isSafeInteger },
}, { timestamps: true });

settlementSchema.index({ groupId: 1, createdAt: -1, _id: -1 });

export const Settlement = model("Settlement", settlementSchema);
