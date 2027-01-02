import "server-only";

import {readFileSync} from "node:fs";
import {join} from "node:path";
import postgres from "postgres";
import {getSupabaseConfig} from "@/lib/supabase/config";

export type Database = ReturnType<typeof postgres>;

const pools = new Map<string, Database>();

export function supabaseProject() {
  const api = getSupabaseConfig();
  return api && /^https:\/\/([a-z0-9]+)\.supabase\.co\/?$/.exec(api.url)?.[1];
}

export function poolUrl(value: string | undefined, role: string, project: string) {
  // Parse without including a malformed secret in an exception or log.
  const url = value && URL.canParse(value) ? new URL(value) : null;
  if (!url || !["postgresql:", "postgres:"].includes(url.protocol) || !url.password ||
      url.username !== role + "." + project || !url.hostname.endsWith(".pooler.supabase.com") ||
      url.port !== "6543" || url.pathname !== "/postgres" || url.search || url.hash) {
    throw new Error("Database pooler configuration unavailable");
  }
  return url.href;
}

// One verified TLS connection per restricted login and warm instance.
export function databasePool(url: string) {
  let sql = pools.get(url);
  if (!sql) {
    sql = postgres(url, {
      max: 1, max_pipeline: 1, prepare: false, fetch_types: false, debug: false,
      ssl: {rejectUnauthorized: true, ca: readFileSync(join(process.cwd(), "certificates", "prod-ca-2021.crt"), "utf8")},
      connect_timeout: 8, idle_timeout: 20, max_lifetime: 300, onnotice: false,
    });
    pools.set(url, sql);
  }
  return sql;
}
