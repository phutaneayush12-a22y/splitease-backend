import { z } from "zod";
import { email } from "./common.validator.js";

const password = z.string().min(1).refine(value => Buffer.byteLength(value, "utf8") <= 72, {
  message: "Password must be at most 72 UTF-8 bytes",
});

export const loginBody = z.strictObject({ email, password });
export const registerBody = loginBody.extend({
  name: z.string().trim().min(1).max(100),
  password: password.refine(value => value.length >= 8, "Password must be at least 8 characters"),
});
