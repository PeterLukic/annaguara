import "server-only";

import {servicesDataMode} from "@/lib/services/mode";

export function appointmentsDataMode() {
  const mode = process.env.APPOINTMENTS_DATA_MODE ?? "demo";
  if (mode !== "demo" && mode !== "supabase") throw new Error("Invalid APPOINTMENTS_DATA_MODE");
  if (mode === "supabase" && servicesDataMode() !== "supabase") {
    throw new Error("Persistent appointments require SERVICES_DATA_MODE=supabase");
  }
  return mode;
}
