"use server";

import {revalidatePath} from "next/cache";
import {appointmentsDataMode} from "@/lib/appointments/mode";
import {staffAccess} from "@/lib/admin/access";
import {deriveAppointments, initialAdminSlots, seedDemoReservations, serviceDurationConflict, todayInLjubljana} from "@/lib/demo/data";
import {validateServiceDraft} from "@/lib/demo/service-validation";
import {getServerClient} from "@/lib/supabase/server";
import {getAdministrativeServices} from "./catalog";
import type {CatalogCommand, CatalogResult} from "./commands";
import {servicesDataMode} from "./mode";
import {isStoredServiceImage, serviceImageSource, serviceImagePrefix} from "./images";
import {maxCatalogImageBytes} from "@/lib/demo/catalog-fields";

export async function changeService(command: CatalogCommand): Promise<CatalogResult> {
  try {
    if (servicesDataMode() !== "supabase") return "failed";
    const client = await getServerClient();
    if (!client || await staffAccess(client) !== "staff") return "failed";
    const {operation, slug} = command;
    let payload: object = {};
    if (operation === "create" || operation === "save") {
      const draft = command.draft;
      if (!draft.image || draft.image.startsWith("data:") || Object.keys(validateServiceDraft(draft)).length) return "failed";
      const services = operation === "save" ? await getAdministrativeServices() : [];
      const current = services.find(item => item.id === slug);
      if (current && draft.duration !== current.duration && appointmentsDataMode() === "demo") {
        const today = todayInLjubljana();
        const schedule = deriveAppointments(initialAdminSlots(today), seedDemoReservations(today), services, Date.now());
        if (serviceDurationConflict(slug, draft.duration, schedule)) return "failed";
      }
      if (isStoredServiceImage(draft.image) && draft.image !== current?.image) {
        const key = draft.image.slice(serviceImagePrefix.length);
        const response = await fetch(serviceImageSource(draft.image), {cache: "no-store", redirect: "error"});
        if (!response.ok) return "failed";
        const data = await response.blob();
        if (!data.size || data.size > maxCatalogImageBytes) return "failed";
        const bytes = Buffer.from(await data.slice(0, 12).arrayBuffer());
        const valid = key.endsWith(".jpg") ? bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
          : key.endsWith(".png") ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
          : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
        if (!valid) return "failed";
      }
      payload = draft;
    } else if (operation === "move") payload = {order: command.order};
    else if (operation === "status") payload = {active: command.active};
    const {error} = await client.rpc("manage_service", {
      operation, target_slug: slug, expected_version: operation === "create" ? null : command.version, draft: payload,
    });
    if (error) return error.code === "40001" ? "stale" : "failed";
  } catch {
    return "failed";
  }
  revalidatePath("/[locale]", "layout");
  return "ok";
}
