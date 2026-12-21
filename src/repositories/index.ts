import { Expense } from "../models/expense.model.js";
import { Group } from "../models/group.model.js";
import { Settlement } from "../models/settlement.model.js";
import { User } from "../models/user.model.js";

export async function initializeIndexes(): Promise<void> {
  for (const model of [User, Group, Expense, Settlement]) {
    await model.init();
  }
}
