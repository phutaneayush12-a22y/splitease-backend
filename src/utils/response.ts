import type { Response } from "express";

export function success(res: Response, data: unknown, status = 200): void {
  res.status(status).json({ success: true, data });
}

export function paginated<T>(items: T[], total: number, page: number, limit: number) {
  return { items, total, page, limit };
}
