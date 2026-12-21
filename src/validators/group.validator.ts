import { z } from "zod";
import { email } from "./common.validator.js";

export const groupBody = z.strictObject({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).default(""),
});

export const memberBody = z.strictObject({ email });
