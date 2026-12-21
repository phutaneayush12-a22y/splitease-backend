import { model, Schema } from "mongoose";

const groupSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, default: "", maxlength: 500 },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  members: [{ type: Schema.Types.ObjectId, ref: "User", required: true }],
  ledgerRevision: { type: Number, default: 0, select: false },
}, { timestamps: true });

groupSchema.index({ members: 1, createdAt: -1, _id: -1 });

export const Group = model("Group", groupSchema);
