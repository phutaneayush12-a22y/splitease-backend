import type { Request } from "express";
import type { z } from "zod";

type RequestInput = "body" | "params" | "query";

export function validate<T extends z.ZodType>(schema: T, req: Request, input: RequestInput): z.output<T> {
  return schema.parse(req[input]);
}
