// Background jobs, shared by the worker process and tests.
import { prisma } from "./lib/db";
import { logger } from "./lib/logger";
import { sendMail } from "./lib/mailer";
import { expireStaleHolds, processDueRefunds } from "./lib/booking";
import { custodyTick } from "./lib/custody";
import { reconcileDaily } from "./lib/operations";
import { opsAlerts } from "./lib/monitoring";

type Handler = (payload: Record<string, unknown>) => Promise<void>;

const handlers: Record<string, Handler> = {
  email: async (p) => sendMail({ to: String(p.to), subject: String(p.subject), text: String(p.text) }),
  // No finance inbox yet: alerts are logged loudly; failed refunds, payouts and reconciliation issues are listed
  // in the finance views (/finance/refunds, /finance/payouts, /finance/reconciliation).
  "finance.alert": async (p) => { logger.error({ alert: p }, "finance attention needed"); },
  // No support inbox yet: overdue rentals are logged and listed for support in the admin views.
  "support.alert": async (p) => { logger.warn({ alert: p }, "rental needs support attention"); },
  // Operational problems (stuck holds, failed refunds, job backlog…). Point a log alert rule at this message.
  "ops.alert": async (p) => { logger.error({ alert: p }, "ops alert"); },
};

/** Claims due outbox jobs with SKIP LOCKED so several workers never run the same job. */
export async function runOutbox(limit = 20) {
  const jobs = await prisma.$queryRaw<{ id: string; topic: string; payload: Record<string, unknown>; attempts: number }[]>`
    UPDATE outbox SET state = 'RUNNING', locked_at = now(), attempts = attempts + 1, updated_at = now()
    WHERE id IN (
      SELECT id FROM outbox WHERE state = 'PENDING' AND next_attempt_at <= now()
      ORDER BY next_attempt_at FOR UPDATE SKIP LOCKED LIMIT ${limit}
    )
    RETURNING id, topic, payload, attempts`;
  for (const j of jobs) {
    try {
      const h = handlers[j.topic];
      if (!h) throw new Error(`No handler for topic ${j.topic}`);
      await h(j.payload);
      await prisma.outbox.update({ where: { id: j.id }, data: { state: "DONE", lockedAt: null } });
    } catch (err) {
      const failed = j.attempts >= 8;
      await prisma.outbox.update({
        where: { id: j.id },
        data: { state: failed ? "FAILED" : "PENDING", lockedAt: null, lastError: String(err).slice(0, 300), nextAttemptAt: new Date(Date.now() + Math.min(3600, 15 * 2 ** j.attempts) * 1000) },
      });
    }
  }
  return jobs.length;
}

let lastOpsCheck = "";

export async function tick(now = new Date()) {
  const expired = await prisma.$transaction((tx) => expireStaleHolds(tx, now));
  const custody = await custodyTick(now);
  const refunds = await processDueRefunds(now);
  const recon = await reconcileDaily(now);
  // Once an hour per process: raise ops alerts for anything the status check flags (deduplicated per hour).
  const hour = now.toISOString().slice(0, 13);
  if (lastOpsCheck !== hour) {
    lastOpsCheck = hour;
    await opsAlerts(now);
  }
  const sent = await runOutbox();
  if (expired || refunds || sent || recon || Object.values(custody).some(Boolean)) logger.info({ expired, refunds, sent, reconciled: recon?.ok, ...custody }, "worker tick");
}
