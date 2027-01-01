import "server-only";

import {z} from "zod";
import {staffAccess} from "@/lib/admin/access";
import {closureOutcomes, localDateTime, reservationStatuses, type DemoReservation, type SlotReservation} from "@/lib/demo/data";
import {paymentMethods, paymentProviders, paymentStatuses, type DemoPayment} from "@/lib/demo/payments";
import type {DemoService} from "@/lib/demo/services";
import {getServerClient} from "@/lib/supabase/server";
import {reservationsDataMode} from "./config";

export type StaffLedger = {asOf?: number; slotReservations?: SlotReservation[]; reservations: DemoReservation[]; records: DemoPayment[]};
type View = "schedule" | "bookings" | "payments" | {slotIds: string[]};

const totals = z.object({gross_cents: z.int().nonnegative(), refunded_cents: z.int().nonnegative(),
  outstanding_cents: z.int().nonnegative(), includes_simulated: z.boolean()});
export type StaffPaymentTotals = z.infer<typeof totals>;

export async function getStaffPaymentTotals(): Promise<StaffPaymentTotals> {
  const client = await getServerClient();
  if (!client || await staffAccess(client) !== "staff") throw new Error("Staff access required");
  const {data, error} = await client.rpc("staff_payment_totals").single();
  if (error) throw new Error("Payment totals unavailable");
  return totals.parse(data);
}

const instant = z.iso.datetime({offset: true});
const change = z.object({id: z.int(), changed_at: instant});
const refund = z.object({state: z.enum(["requested", "processing", "succeeded", "failed"]), amount_cents: z.int(), requested_at: instant});
const payment = z.object({
  id: z.uuid(),
  provider: z.enum(paymentProviders), method: z.enum(paymentMethods), status: z.enum(paymentStatuses), due_cents: z.int(), received_cents: z.int(),
  payment_history: z.array(change.extend({status: z.enum(paymentStatuses)})), refunds: z.array(refund),
});
const row = z.object({
  id: z.uuid(), reference: z.string(), slot_id: z.uuid(), service_id_at_booking: z.uuid(), created_at: instant,
  name_en: z.string(), name_sl: z.string(), starts_at: instant, ends_at: instant,
  count: z.int().positive(), status: z.enum(reservationStatuses), pricing_mode: z.enum(["perBooking", "perParticipant"]),
  participant_term: z.enum(["children", "participants"]), unit_cents: z.int(), total_cents: z.int(),
  customer_name: z.string().nullish(), customer_email: z.string().nullish(), phone_e164: z.string().nullish(),
  reservation_status_history: z.array(change.extend({status: z.enum(reservationStatuses), disposition: z.enum(closureOutcomes).nullable()})).optional(),
  payments: z.union([z.array(payment).max(1), payment, z.null()]).optional(),
});

const slotRow = row.pick({id: true, slot_id: true, reference: true, starts_at: true, ends_at: true,
  count: true, participant_term: true, status: true});

function interval(r: z.infer<typeof slotRow>) {
  const [date, time] = localDateTime(Date.parse(r.starts_at)).split("T");
  const duration = (Date.parse(r.ends_at) - Date.parse(r.starts_at)) / 60000;
  if (!Number.isInteger(duration) || duration <= 0) throw new Error("Invalid reservation interval");
  return {date, time, duration};
}

const snapshotFields = "id,reference,slot_id,service_id_at_booking,created_at,name_en,name_sl,starts_at,ends_at,count,status,pricing_mode,participant_term,unit_cents,total_cents";
const historyFields = "reservation_status_history(id,status,changed_at,disposition),payments(id,provider,method,status,due_cents,received_cents,payment_history(id,status,changed_at),refunds(state,amount_cents,requested_at))";

function ordered<T extends {id: number; changed_at: string}>(entries: T[]) {
  return entries.sort((a,b) => Date.parse(a.changed_at) - Date.parse(b.changed_at) || a.id - b.id);
}

export async function getStaffLedger(view: View, services: DemoService[]): Promise<StaffLedger> {
  if (reservationsDataMode() !== "supabase") throw new Error("Reservation database disabled");
  const client = await getServerClient();
  if (!client || await staffAccess(client) !== "staff") throw new Error("Staff access required");
  const asOf = Date.now();
  // PostgREST encodes IN filters in the URL. Page each bounded set independently.
  const readPages = async <T extends {id: string}>(fields: string, schema: z.ZodType<T>, scope: View) => {
    const rows: T[] = [];
    let after: string | undefined;
    for (;;) {
      let query = client.from("reservations").select(fields).order("id").limit(200);
      if (typeof scope === "object") query = query.in("slot_id", scope.slotIds);
      if (scope === "schedule") query = query.in("status", ["pending", "confirmed"]).gt("ends_at", new Date(asOf).toISOString());
      if (after) query = query.gt("id", after);
      const {data, error} = await query;
      if (error || !Array.isArray(data)) throw new Error("Reservation ledger unavailable");
      if (!data.length) return rows;
      const page = z.array(schema).parse(data);
      rows.push(...page);
      after = page[page.length - 1].id;
    }
  };

  if (typeof view === "object") {
    const ids = [...new Set(view.slotIds)];
    const slotReservations: SlotReservation[] = [];
    for (let i = 0; i < ids.length; i += 50) {
      const rows = await readPages("id,slot_id,reference,starts_at,ends_at,count,participant_term,status",
        slotRow, {slotIds: ids.slice(i, i + 50)});
      for (const r of rows) {
        slotReservations.push({...interval(r), slotId: r.slot_id, reference: r.reference, participantCount: r.count,
          participantTerm: r.participant_term, status: r.status});
      }
    }
    return {asOf, slotReservations, reservations: [], records: []};
  }

  const full = view !== "schedule";
  const fields = full ? [snapshotFields, "customer_name", ...(view === "payments" ? [] : ["customer_email,phone_e164"]), historyFields].join(",") : snapshotFields;
  const rows = await readPages(fields, row, view);
  const slugs = new Map(services.map(service => [service.databaseId, service.id]));
  const reservations: DemoReservation[] = [];
  const records: DemoPayment[] = [];
  for (const r of rows.sort((a,b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id.localeCompare(a.id))) {
    const {date, time, duration} = interval(r);
    const shared = {reference: r.reference, serviceName: {en: r.name_en, sl: r.name_sl}, date, time,
      participantCount: r.count, serviceId: slugs.get(r.service_id_at_booking) ?? r.service_id_at_booking};
    reservations.push({...shared, id: r.id, duration, status: r.status, slotId: r.slot_id, participantTerm: r.participant_term,
      pricingMode: r.pricing_mode, unitPriceCents: r.unit_cents, totalPriceCents: r.total_cents,
      history: ordered(r.reservation_status_history ?? []).map(h => ({status: h.status, changedAt: h.changed_at, disposition: h.disposition})),
      ...(full ? {contact: {name: r.customer_name ?? null, email: r.customer_email ?? null, phone: r.phone_e164 ?? null}} : {})});
    if (!full) continue;
    if (!r.reservation_status_history || r.payments === undefined) throw new Error("Incomplete reservation ledger");
    const p = Array.isArray(r.payments) ? r.payments[0] : r.payments;
    if ((r.total_cents > 0) !== !!p) throw new Error("Incomplete reservation payment relationship");
    if (!p) continue;
    const refunds = p.refunds.map(f => ({state: f.state, cents: f.amount_cents, requestedAt: f.requested_at}));
    records.push({...shared, id: p.id, customer: r.customer_name ?? null, priceCents: p.due_cents, status: p.status,
      method: p.method, provider: p.provider, receivedCents: p.received_cents, refunds,
      history: ordered(p.payment_history).map(h => ({status: h.status, changedAt: h.changed_at})),
      refundedCents: refunds.reduce((sum,f) => sum + (f.state === "succeeded" ? f.cents : 0), 0)});
  }
  return {asOf, reservations, records};
}
