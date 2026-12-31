"use server";

import {revalidatePath} from "next/cache";
import {z} from "zod";
import {appointmentStart, validDateKey} from "@/lib/demo/data";
import {validParticipantCount} from "@/lib/demo/capacity";
import {getServiceBySlug} from "@/lib/services/catalog";
import {getPublicSlot, staffScheduleClient} from "./schedule";

type Edit = {serviceUuid: string; date: string; time: string; capacity: number};
type Target = {id: string; version: string};
type Command = ({op: "create"} & Edit) | ({op: "update"} & Edit & Target) | ({op: "withdraw"} & Target);
export type WriteFailure = "invalid" | "past" | "invalidCapacity" | "stale" | "inactive" | "forbidden" | "unavailable" | "duplicate" | "overlap";
export type WriteResult = {ok: true} | {ok: false; reason: WriteFailure};

export async function changeAppointment(command: Command): Promise<WriteResult> {
  try {
    const client = await staffScheduleClient();
    if (!client) return {ok: false, reason: "forbidden"};
    if (command.op !== "create" && (!z.uuid().safeParse(command.id).success ||
      !z.iso.datetime({offset: true}).safeParse(command.version).success)) return {ok: false, reason: "stale"};
    let rpc: string;
    let args: Record<string, unknown> = {};
    let start = NaN;
    if (command.op === "create" || command.op === "update") {
      if (!Number.isInteger(command.capacity) || command.capacity < 1 || command.capacity > 1000)
        return {ok: false, reason: "invalidCapacity"};
      start = appointmentStart(command);
      if (!z.uuid().safeParse(command.serviceUuid).success || !validDateKey(command.date) || !Number.isFinite(start))
        return {ok: false, reason: "invalid"};
      const now = Date.now();
      if (start <= now) {
        if (command.op === "create") return {ok: false, reason: "past"};
        // Only capacity may differ on the stored, still-running interval. The write RPC
        // checks group type, occupancy, end time and expected version under the calendar lock.
        const {data, error} = await client.rpc("read_staff_schedule", {p_from: new Date(now).toISOString(), p_until: "infinity"})
          .select("id").eq("id", command.id).eq("service_id", command.serviceUuid)
          .eq("starts_at", new Date(start).toISOString()).is("withdrawn_at", null).maybeSingle();
        if (error) return {ok: false, reason: error.code === "42501" ? "forbidden" : "unavailable"};
        if (!data) return {ok: false, reason: "past"};
      }
      args = {p_service_id: command.serviceUuid, p_local_start: `${command.date}T${command.time}`, p_capacity: command.capacity};
      rpc = command.op === "create" ? "create_appointment" : "update_appointment";
    } else if (command.op === "withdraw") rpc = "withdraw_appointment";
    else return {ok: false, reason: "invalid"};
    if (command.op !== "create") Object.assign(args, {p_id: command.id, p_expected_version: command.version});
    const {error} = await client.rpc(rpc, args);
    if (error) {
      if (error.code === "23P01") {
        const {data} = await client.rpc("read_staff_schedule", {p_from: new Date(start).toISOString(),
          p_until: new Date(start + 1).toISOString()}).is("withdrawn_at", null).eq("starts_at", new Date(start).toISOString());
        return {ok: false, reason: data?.some((row: {id: string}) => command.op === "create" || row.id !== command.id) ? "duplicate" : "overlap"};
      }
      if (error.code === "40001") return {ok: false, reason: "stale"};
      if (error.code === "42501") return {ok: false, reason: "forbidden"};
      if (error.code === "22007") return {ok: false, reason: "invalid"};
      if (error.code === "P0002" || error.code === "23503") return {ok: false, reason: "inactive"};
      if (error.code === "23514") {
        if (/capacity|one place/i.test(error.message)) return {ok: false, reason: "invalidCapacity"};
        if (/future|started/i.test(error.message)) return {ok: false, reason: "past"};
        if (/archived|active/i.test(error.message)) return {ok: false, reason: "inactive"};
        return {ok: false, reason: "invalid"};
      }
      return {ok: false, reason: "unavailable"};
    }
    revalidatePath("/[locale]", "layout");
    return {ok: true};
  } catch {
    return {ok: false, reason: "unavailable"};
  }
}

type SelectionCheck = {id: string; slug: string; date: string; time: string; duration: number; count: number;
  priceCents: number; pricingMode: string; serviceType: string; participantTerm: string};

export async function checkBookingSelection(check: SelectionCheck): Promise<"available" | "changed" | "unavailable"> {
  try {
    if (!z.uuid().safeParse(check.id).success || !/^[a-z0-9-]{1,100}$/.test(check.slug)) return "changed";
    const [slot, service] = await Promise.all([getPublicSlot(check.id, check.slug), getServiceBySlug(check.slug)]);
    return slot && service && slot.serviceId === service.id && slot.date === check.date && slot.time === check.time
      && slot.duration === check.duration && service.priceCents === check.priceCents && service.pricingMode === check.pricingMode
      && service.participantTerm === check.participantTerm && service.serviceType === check.serviceType
      && validParticipantCount(service.serviceType, check.count, slot.capacity) ? "available" : "changed";
  } catch {
    return "unavailable";
  }
}
