import type { RequestHandler } from "express";
import { prisma } from "./db";
import { AppError } from "./errors";

/** Fixed-window counter stored in PostgreSQL, so limits hold across API instances. */
export async function hit(key: string, limit: number, windowSec: number) {
  const now = Date.now();
  const windowStart = new Date(now - (now % (windowSec * 1000)));
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO rate_limit_buckets (key, window_start, count) VALUES (${key}, ${windowStart}, 1)
    ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limit_buckets.count + 1
    RETURNING count`;
  if ((rows[0]?.count ?? 0) > limit) throw new AppError("RATE_LIMITED", "Too many attempts. Please wait and try again.");
}

/** Throttle by IP and, when the body has an email, by account. */
export const throttle = (action: string, limit: number, windowSec: number): RequestHandler =>
  async (req, _res, next) => {
    await hit(`${action}:ip:${req.ip}`, limit, windowSec);
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : null;
    if (email) await hit(`${action}:acct:${email}`, limit, windowSec);
    next();
  };
