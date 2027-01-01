"use server";

import {revalidatePath} from "next/cache";
import {z} from "zod";
import {staffAccess} from "@/lib/admin/access";
import {closureOutcomes, type ClosureOutcome} from "@/lib/demo/data";
import {getServerClient} from "@/lib/supabase/server";
import {reservationsDataMode} from "./config";

const target = z.object({id: z.uuid()});
const command = z.discriminatedUnion("action", [
  target.extend({action: z.literal("confirm")}).strict(),
  target.extend({action: z.enum(["reject", "cancel"]), disposition: z.enum(["shared", "release", "remove"]),
    refundCents: z.int().nonnegative(), reimbursed: z.boolean()}).strict(),
]);
type Failure = {ok: false; reason: "invalidTransition" | "stale" | "forbidden" | "unavailable"};
type Result = {ok: true; disposition: ClosureOutcome | null; refunded: boolean} | Failure;

async function staffWriteClient() {
  if (reservationsDataMode() !== "supabase") return {error: "unavailable"} as const;
  const client = await getServerClient();
  const access = await staffAccess(client);
  if (!client || access === "unavailable") return {error: "unavailable"} as const;
  if (access !== "staff") return {error: "forbidden"} as const;
  return {client};
}

function commandFailure(code: string): Failure {
  if (code === "42501") return {ok: false, reason: "forbidden"};
  if (code === "40001") return {ok: false, reason: "stale"};
  if (["P0002", "23514", "23505"].includes(code)) return {ok: false, reason: "invalidTransition"};
  return {ok: false, reason: "unavailable"};
}

export async function transitionReservation(input: z.input<typeof command>): Promise<Result> {
  try {
    const parsed = command.safeParse(input);
    if (!parsed.success) return {ok: false, reason: "invalidTransition"};
    const {client, error: denied} = await staffWriteClient();
    if (denied) return {ok: false, reason: denied};

    // Each action identifies exactly one allowed source status. E1 checks it and
    // the reviewed closure terms after acquiring its transaction and row locks.
    const cmd = parsed.data;
    const closure = cmd.action === "confirm" ? null : cmd;
    const {data, error} = await client.rpc("manage_reservation", {
      p_id: cmd.id, p_action: cmd.action, p_amount: closure?.refundCents ?? 0,
      p_disposition: closure?.disposition ?? null, p_reimbursed: closure?.reimbursed ?? false,
    });
    if (error) return commandFailure(error.code);

    revalidatePath("/[locale]", "layout");
    if (!closure && data === "confirmed") return {ok: true, disposition: null, refunded: false};
    const outcome = z.enum(closureOutcomes).safeParse(data);
    if (closure && outcome.success) return {ok: true, disposition: outcome.data, refunded: closure.refundCents > 0};
    return {ok: false, reason: "unavailable"};
  } catch {
    return {ok: false, reason: "unavailable"};
  }
}

const paymentCommand = target.extend({
  action: z.enum(["collect", "refund"]), amount: z.int().positive(), reimbursed: z.boolean(),
}).strict();

export async function recordPayment(input: z.input<typeof paymentCommand>): Promise<{ok: true} | Failure> {
  try {
    const parsed = paymentCommand.safeParse(input);
    if (!parsed.success) return {ok: false, reason: "invalidTransition"};
    const {client, error: denied} = await staffWriteClient();
    if (denied) return {ok: false, reason: denied};
    const {id, action, amount, reimbursed} = parsed.data;
    const {data, error} = await client.rpc("manage_reservation", {
      p_id: id, p_action: action, p_amount: amount, p_disposition: null, p_reimbursed: reimbursed,
    });
    if (error) return commandFailure(error.code);
    if (data !== (action === "collect" ? "paid" : "refunded")) return {ok: false, reason: "unavailable"};
    revalidatePath("/[locale]", "layout");
    return {ok: true};
  } catch {
    return {ok: false, reason: "unavailable"};
  }
}

const settingsCommand = z.object({
  version: z.int().positive(),
  methods: z.object({card: z.boolean(), appointment: z.boolean()}).strict(),
  policy: z.object({en: z.string().trim().max(500), sl: z.string().trim().max(500)}).strict(),
}).strict();

export async function saveBookingSettings(input: z.input<typeof settingsCommand>): Promise<{ok: true} | Failure> {
  try {
    const parsed = settingsCommand.safeParse(input);
    if (!parsed.success) return {ok: false, reason: "invalidTransition"};
    const {client, error: denied} = await staffWriteClient();
    if (denied) return {ok: false, reason: denied};
    const {version, methods, policy} = parsed.data;
    const {error} = await client.rpc("update_booking_settings", {
      p_version: version, p_card: methods.card, p_appointment: methods.appointment, p_en: policy.en, p_sl: policy.sl,
    });
    if (error) return commandFailure(error.code);
    revalidatePath("/[locale]", "layout");
    return {ok: true};
  } catch {
    return {ok: false, reason: "unavailable"};
  }
}
