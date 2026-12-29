"use server";

import {getLocale} from "next-intl/server";
import {z} from "zod";
import {redirect} from "@/i18n/navigation";
import {isDemoAdminSection} from "@/lib/demo/admin-sections";
import {getServerClient} from "@/lib/supabase/server";
import {staffAccess} from "./access";

export async function checkAdminAccess() {
  return staffAccess(await getServerClient());
}

export async function signIn(section: string, _previous: string | null, form: FormData) {
  const locale = await getLocale();
  const email = z.email().max(254).safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return "invalidEmail";
  const password = form.get("password");
  if (typeof password !== "string" || !password || password.length > 4096) return "invalidPassword";
  const client = await getServerClient({writeCookies: true});
  if (!client) return "unavailable";
  try {
    const {error} = await client.auth.signInWithPassword({email: email.data, password});
    if (error) {
      if (error.status === 429) return "rateLimited";
      return error.status && error.status < 500 ? "credentials" : "unavailable";
    }
    const access = await staffAccess(client);
    if (access !== "staff") {
      await client.auth.signOut({scope: "local"});
      return access === "denied" ? "denied" : "unavailable";
    }
  } catch {
    return "unavailable";
  }
  return redirect({locale, href: `/admin/${isDemoAdminSection(section) ? section : "dashboard"}`});
}

export async function signOut() {
  const locale = await getLocale();
  const client = await getServerClient({writeCookies: true});
  // A disabled staff member must still be able to end their own session.
  if (client) await client.auth.signOut({scope: "local"});
  redirect({locale, href: "/admin/login"});
}
