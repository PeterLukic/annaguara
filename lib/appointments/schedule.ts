import "server-only";

import type {SupabaseClient} from "@supabase/supabase-js";
import {z} from "zod";
import {staffAccess} from "@/lib/admin/access";
import {localDateTime, type DemoSlot} from "@/lib/demo/data";
import type {DemoService} from "@/lib/demo/services";
import {publicClient} from "@/lib/services/catalog";
import {getServerClient} from "@/lib/supabase/server";
import {appointmentsDataMode} from "./mode";

const interval = z.object({starts_at: z.iso.datetime({offset: true}), ends_at: z.iso.datetime({offset: true})});
const publicRow = interval.extend({slot_id: z.uuid(), service_slug: z.string(), available_places: z.int().positive()});
const staffRow = interval.extend({id: z.uuid(), service_id: z.uuid(), capacity: z.int().positive(),
  updated_at: z.iso.datetime({offset: true})});

function slot(id: string, serviceId: string, row: z.infer<typeof interval>, capacity: number, version?: string): DemoSlot {
  const start = Date.parse(row.starts_at);
  const duration = (Date.parse(row.ends_at) - start) / 60000;
  if (!Number.isInteger(duration) || duration <= 0 || duration > 1440) throw new Error("Invalid appointment interval");
  const [date, time] = localDateTime(start).split("T");
  return {id, serviceId, date, time, duration, capacity, version};
}

function fromPublic(row: z.infer<typeof publicRow>) {
  return slot(row.slot_id, row.service_slug, row, row.available_places);
}

export async function staffScheduleClient() {
  if (appointmentsDataMode() !== "supabase") throw new Error("Appointment database disabled");
  const client = await getServerClient();
  if (!client || await staffAccess(client) !== "staff") return null;
  return client;
}

// Read all future pages in database order, including schedules beyond the Data API row cap.
async function readPages(client: SupabaseClient, staff: boolean) {
  const from = new Date().toISOString();
  const rpc = staff ? "read_staff_schedule" : "read_public_availability";
  const rows: unknown[] = [];
  for (;;) {
    let query = client.rpc(rpc, {p_from: from, p_until: "infinity"}, {count: "exact"}).order("starts_at");
    if (staff) query = query.is("withdrawn_at", null);
    const {data, error, count} = await query.range(rows.length, rows.length + 249);
    if (error || !Array.isArray(data)) throw new Error("Appointment schedule unavailable");
    rows.push(...data);
    if (!data.length || (count !== null && rows.length >= count)) return rows;
  }
}

export async function getPublicAvailability() {
  if (appointmentsDataMode() !== "supabase") throw new Error("Appointment database disabled");
  return z.array(publicRow).parse(await readPages(await publicClient(), false)).map(fromPublic);
}

export async function getStaffSchedule(services: DemoService[]) {
  const client = await staffScheduleClient();
  if (!client) throw new Error("Staff access required");
  if (services.some(s => !s.databaseId)) throw new Error("Missing staff catalog UUID mapping");
  const slugs = new Map(services.map(s => [s.databaseId, s.id]));
  return z.array(staffRow).parse(await readPages(client, true)).map(row => {
    const slug = slugs.get(row.service_id);
    if (!slug) throw new Error("Unknown appointment service");
    return slot(row.id, slug, row, row.capacity, row.updated_at);
  });
}

export async function getPublicSlot(id: string, slug: string) {
  if (appointmentsDataMode() !== "supabase") throw new Error("Appointment database disabled");
  const client = await publicClient();
  const {data, error} = await client.rpc("read_public_availability", {
    p_from: new Date().toISOString(), p_until: "infinity", p_service_slug: slug,
  }).eq("slot_id", id).maybeSingle();
  if (error) throw new Error("Appointment availability unavailable");
  return data ? fromPublic(publicRow.parse(data)) : null;
}
