// Dev mailer: writes each message as JSON into MAIL_DIR. A real SMTP/API transport
// is plugged in here for production; until then production sending is disabled.
import { mkdir, writeFile, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "./env";
import { logger } from "./logger";

export interface Mail { to: string; subject: string; text: string }

export async function sendMail(mail: Mail) {
  if (env.isProd) throw new Error("No production mail transport configured");
  await mkdir(env.MAIL_DIR, { recursive: true });
  const file = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`;
  await writeFile(join(env.MAIL_DIR, file), JSON.stringify({ from: env.MAIL_FROM, ...mail, sentAt: new Date() }, null, 2));
  logger.info({ to: mail.to, subject: mail.subject }, "dev mail written");
}

export async function listMail(limit = 20) {
  await mkdir(env.MAIL_DIR, { recursive: true });
  const files = (await readdir(env.MAIL_DIR)).sort().reverse().slice(0, limit);
  return Promise.all(files.map(async (f) => JSON.parse(await readFile(join(env.MAIL_DIR, f), "utf8"))));
}
