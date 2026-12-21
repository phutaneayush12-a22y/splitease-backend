import { z } from "zod";
import { amount, objectId } from "./common.validator.js";

export const settlementBody = z.strictObject({ toUserId: objectId, amount });
