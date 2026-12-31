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
  target.extend({action: z.enum(["reject", "cancel"]), disposition: z.enum(["release", "remove"]),
    refundCents: z.int().nonnegative()}).strict(),
]);
type Result = {ok: true; disposition: ClosureOutcome | null; refunded: boolean}
  | {ok: false; reason: "invalidTransition" | "forbidden" | "unavailable"};

export async function transitionReservation(input: z.input<typeof command>): Promise<Result> {
  try {
    if (reservationsDataMode() !== "supabase") return {ok: false, reason: "unavailable"};
    const parsed = command.safeParse(input);
    if (!parsed.success) return {ok: false, reason: "invalidTransition"};
    const client = await getServerClient();
    const access = await staffAccess(client);
    if (!client || access === "unavailable") return {ok: false, reason: "unavailable"};
    if (access !== "staff") return {ok: false, reason: "forbidden"};

    // Each action identifies exactly one allowed source status. E1 checks it and
    // the reviewed closure terms after acquiring its transaction and row locks.
    const cmd = parsed.data;
    const closure = cmd.action === "confirm" ? null : cmd;
    const {data, error} = await client.rpc("manage_reservation", {
      p_id: cmd.id, p_action: cmd.action, p_amount: closure?.refundCents ?? 0,
      p_disposition: closure?.disposition ?? "release",
    });
    if (error) {
      if (error.code === "42501") return {ok: false, reason: "forbidden"};
      if (["P0002", "23514", "23505", "40001"].includes(error.code)) return {ok: false, reason: "invalidTransition"};
      return {ok: false, reason: "unavailable"};
    }

    revalidatePath("/[locale]", "layout");
    if (!closure && data === "confirmed") return {ok: true, disposition: null, refunded: false};
    const outcome = z.enum(closureOutcomes).safeParse(data);
    if (closure && outcome.success) return {ok: true, disposition: outcome.data, refunded: closure.refundCents > 0};
    return {ok: false, reason: "unavailable"};
  } catch {
    return {ok: false, reason: "unavailable"};
  }
}
