import "server-only";

export function servicesDataMode() {
  const mode = process.env.SERVICES_DATA_MODE ?? "demo";
  if (mode !== "demo" && mode !== "supabase") throw new Error("Invalid SERVICES_DATA_MODE");
  return mode;
}
