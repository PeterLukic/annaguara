import "server-only";

import {createClient} from "@supabase/supabase-js";
import {connection} from "next/server";
import {z} from "zod";
import {staffAccess} from "@/lib/admin/access";
import {initialServices} from "@/lib/demo/services";
import {getSupabaseConfig} from "@/lib/supabase/config";
import {getServerClient} from "@/lib/supabase/server";
import {servicesDataMode} from "./mode";

const bilingual = z.object({en: z.string().min(1), sl: z.string().min(1)});
const publicRow = z.object({
  id: z.string(), order: z.number().int().positive(), image: z.string(), duration: z.number().int().positive(),
  priceCents: z.number().int().nonnegative(), serviceType: z.enum(["individual","group"]),
  defaultCapacity: z.number().int().positive(), pricingMode: z.enum(["perBooking","perParticipant"]),
  participantTerm: z.enum(["participants","children"]), name: bilingual, shortDescription: bilingual, fullDescription: bilingual,
});
// Staff can repair incomplete imports that the public RLS policies hide.
const editableText = z.object({en: z.string(), sl: z.string()});
const staffRow = publicRow.extend({
  databaseId: z.uuid().optional(), version: z.string().min(1), active: z.boolean(), name: editableText, shortDescription: editableText, fullDescription: editableText,
});

export async function publicClient() {
  await connection();
  const config = getSupabaseConfig();
  if (!config) throw new Error("Missing service catalog configuration");
  return createClient(config.url, config.key, {
    auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
    global: {fetch: (input, init) => fetch(input, {...init, cache: "no-store"})},
  });
}

export async function getPublicServices() {
  if (servicesDataMode() === "demo") return initialServices.filter(service => service.active);
  const client = await publicClient();
  // One snapshot, including catalogs beyond the PostgREST table page limit.
  const {data, error} = await client.rpc("published_service_catalog");
  if (error) throw new Error("Service catalog unavailable");
  return z.array(publicRow).parse(data).map(service => ({...service, active: true}));
}

export async function getServiceBySlug(slug: string) {
  if (servicesDataMode() === "demo") return initialServices.find(service => service.active && service.id === slug);
  const client = await publicClient();
  const {data, error} = await client.from("public_services").select("*").eq("id", slug).maybeSingle();
  if (error) throw new Error("Service catalog unavailable");
  return data ? {...publicRow.parse(data), active: true} : undefined;
}

export async function getAdministrativeServices() {
  if (servicesDataMode() === "demo") return initialServices;
  const client = await getServerClient();
  if (!client || await staffAccess(client) !== "staff") throw new Error("Staff access required");
  const {data, error} = await client.rpc("admin_service_catalog");
  if (error) throw new Error("Administrative catalog unavailable");
  return z.array(staffRow).parse(data);
}
