import "server-only";

import {z} from "zod";
import {notificationKinds} from "@/lib/email/templates";
import type {DeliveryResult, EmailMessage} from "@/lib/email/transport";
import {databasePool, poolUrl, supabaseProject, type Database} from "@/lib/server/database-pool";
import type {ServerEnvironment} from "@/lib/server/environment";

const claimed = z.object({
  id: z.uuid(), token: z.uuid(), kind: z.enum(notificationKinds), audience: z.enum(["customer", "staff"]),
  locale: z.enum(["en", "sl"]), message: z.record(z.string(), z.unknown()).nullable(),
  details: z.looseObject({email: z.string().nullish()}).nullable(), idempotency_key: z.string().min(1).max(256),
});
export type ClaimedNotification = z.infer<typeof claimed>;
export type Outcome = "captured" | "stale_sender" | DeliveryResult["outcome"];

// Builds before F1.2 accept only "annaguara_mailer", which has no access to the queue. Use a new login name
// whenever older deployments must not run the worker, because their URLs and variables stay active.
const mailerLogin = "annaguara_mailer_v2";

export function notificationDatabase() {
  const project = supabaseProject();
  if (!project) throw new Error("Notification database unavailable");
  return databasePool(poolUrl(process.env.NOTIFICATIONS_DATABASE_URL, mailerLogin, project));
}

export function notificationStore(sql: Database, environment: ServerEnvironment["appEnv"]) {
  return {
    async sweep() {
      await sql`select annaguara_notifications.sweep(${environment})`;
    },
    async claim() {
      const [row] = await sql`select annaguara_notifications.claim(${environment}) as job`;
      return row?.job ? claimed.parse(row.job) : null;
    },
    async beginSend(job: ClaimedNotification, message: EmailMessage | null) {
      const payload = message ? sql.json(message) : null;
      const [row] = await sql`select annaguara_notifications.begin_send(${job.id}::uuid, ${job.token}::uuid, ${payload}::jsonb) as message`;
      return (row?.message ?? null) as EmailMessage | null;
    },
    async finish(job: ClaimedNotification, outcome: Outcome, result: {providerId?: string | null; code?: string; retryAfter?: number | null} = {}) {
      const [row] = await sql`select annaguara_notifications.finish(${job.id}::uuid, ${job.token}::uuid, ${outcome},
        ${result.providerId ?? null}, ${result.code ?? null}, ${result.retryAfter ?? null}::integer) as state`;
      return (row?.state ?? null) as string | null;
    },
  };
}
export type NotificationStore = ReturnType<typeof notificationStore>;
