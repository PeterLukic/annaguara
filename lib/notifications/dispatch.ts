import "server-only";

import {randomUUID} from "node:crypto";
import postgres from "postgres";
import {renderNotification} from "@/lib/email/templates";
import {senderRefusals, sendWithResend, type DeliveryResult, type EmailMessage} from "@/lib/email/transport";
import {reservationsDataMode} from "@/lib/reservations/config";
import {classify} from "@/lib/reservations/diagnostics";
import {getServerEnvironment, type EmailTransport} from "@/lib/server/environment";
import {notificationDatabase, notificationStore, type ClaimedNotification, type NotificationStore} from "./database";

const MAX_MESSAGES = 20;
const MAX_RUN_MS = 25_000;

export type DispatchSummary = {status: "ok" | "paused"; states: Record<string, number>};
export type DispatchResult = DispatchSummary | {status: "disabled"} | {status: "unavailable"; correlationId: string};

function compose(job: ClaimedNotification, transport: EmailTransport): EmailMessage | null {
  const live = transport.mode === "live";
  const recipient = live ? job.audience === "staff" ? transport.to : job.details?.email : transport.sink;
  if (!recipient) return null;
  return {
    from: live ? transport.from : transport.sink,
    to: [recipient],
    ...(live ? {} : {reply_to: transport.sink}),
    ...renderNotification(job.kind, job.audience, job.locale, job.details),
    tags: [{name: "notification_id", value: job.id}, {name: "kind", value: job.kind}],
  };
}

const sqlState = (error: unknown) => error instanceof postgres.PostgresError ? error.code : null;

async function deliver(store: NotificationStore, transport: EmailTransport, job: ClaimedNotification) {
  let message: EmailMessage | null = null;
  if (!job.message) {
    try {
      message = compose(job, transport);
    } catch {
      return store.finish(job, "failed", {code: "template_failed"});
    }
    if (!message) return store.finish(job, "failed", {code: "recipient_missing"});
  }
  let stored: EmailMessage | null;
  try {
    stored = await store.beginSend(job, message);
  } catch (error) {
    if (sqlState(error) === "23514") return store.finish(job, "failed", {code: "message_refused"});
    throw error;
  }
  // The lease or a deadline ended first.
  if (!stored) return "withheld";
  if (transport.mode !== "live") return store.finish(job, "captured");

  const result: DeliveryResult = await sendWithResend(transport, stored, job.idempotency_key);
  if (result.outcome === "accepted") return store.finish(job, "accepted", {providerId: result.providerId});
  // A replaced sender was refused, which says nothing about the current one. A refused credential always pauses the queue.
  const staleSender = result.outcome === "blocked" && senderRefusals.includes(result.code) && stored.from !== transport.from;
  const outcome = staleSender ? "stale_sender" : result.outcome;
  return store.finish(job, outcome, {code: result.code, retryAfter: result.retryAfter});
}

// Any scheduler can call this repeatedly. The database decides what is due and who owns it.
export async function runDispatch(store: NotificationStore, transport: EmailTransport): Promise<DispatchSummary> {
  const states: Record<string, number> = {};
  const deadline = Date.now() + MAX_RUN_MS;
  await store.sweep();
  try {
    for (let sent = 0; sent < MAX_MESSAGES && Date.now() < deadline; sent += 1) {
      const job = await store.claim();
      if (!job) break;
      const state = await deliver(store, transport, job) ?? "lease_lost";
      states[state] = (states[state] ?? 0) + 1;
    }
  } catch (error) {
    if (sqlState(error) !== "55000") throw error;
    return {status: "paused", states};
  }
  return {status: "ok", states};
}

export async function dispatchNotifications(): Promise<DispatchResult> {
  try {
    if (reservationsDataMode() === "demo") return {status: "disabled"};
    const deployment = getServerEnvironment();
    if (!deployment) throw new Error("Notification environment unavailable");
    return await runDispatch(notificationStore(notificationDatabase(), deployment.appEnv), deployment.email);
  } catch (error) {
    // Log codes only. Error messages can contain addresses or connection details.
    const correlationId = randomUUID();
    console.error(JSON.stringify({event: "notification.dispatch.failed", correlationId,
      ...(classify(error) ?? {category: "configuration", code: null})}));
    return {status: "unavailable", correlationId};
  }
}
