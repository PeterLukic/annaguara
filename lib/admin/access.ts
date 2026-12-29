import "server-only";

import type {SupabaseClient} from "@supabase/supabase-js";
import {redirect} from "@/i18n/navigation";
import type {AppLocale} from "@/i18n/routing";
import type {DemoAdminSection} from "@/lib/demo/admin-sections";
import {getServerClient} from "@/lib/supabase/server";

export async function staffAccess(client: SupabaseClient | null) {
  if (!client) return "unavailable";
  try {
    const {data: {user}, error} = await client.auth.getUser();
    if (error || !user) return error?.status && error.status >= 500 ? "unavailable" : "anonymous";
    const profile = await client.from("admin_profiles").select("role, is_active").eq("id", user.id).maybeSingle();
    if (profile.error) return "unavailable";
    return profile.data?.is_active === true && ["admin", "owner"].includes(profile.data.role) ? "staff" : "denied";
  } catch {
    return "unavailable";
  }
}

export async function requireStaff(locale: AppLocale, section: DemoAdminSection = "dashboard") {
  const access = await staffAccess(await getServerClient());
  if (access !== "staff") {
    redirect({locale, href: {pathname: "/admin/login", query: {section, ...(access === "anonymous" ? {} : {status: access})}}});
  }
}
