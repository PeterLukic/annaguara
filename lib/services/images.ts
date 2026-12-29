import {getSupabaseConfig} from "@/lib/supabase/config";

export const serviceImageBucket = "service-images";
export const serviceImagePrefix = "/service-images/";
export function isStoredServiceImage(path: string) {
  return /^\/service-images\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(jpg|png|webp)$/.test(path);
}

export function serviceImageSource(path: string) {
  if (!isStoredServiceImage(path)) return path;
  const config = getSupabaseConfig();
  if (!config) throw new Error("Missing service image configuration");
  return new URL("/storage/v1/object/public" + path, config.url).href;
}
