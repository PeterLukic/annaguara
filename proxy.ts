import {createServerClient, type SetAllCookies} from "@supabase/ssr";
import createMiddleware from "next-intl/middleware";
import type {NextRequest} from "next/server";

import {routing} from "./i18n/routing";
import {getSupabaseConfig} from "./lib/supabase/config";

const localize = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const supabase = getSupabaseConfig();
  if (!/^\/(?:(?:en|sl)\/)?admin(?:\/|$)/.test(request.nextUrl.pathname) || !supabase) {
    return localize(request);
  }
  const outgoing: Parameters<SetAllCookies>[0] = [];
  const cacheHeaders = new Headers();
  const client = createServerClient(supabase.url, supabase.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(updates, headers) {
        for (const cookie of updates) request.cookies.set(cookie.name, cookie.value);
        outgoing.push(...updates);
        for (const [name, value] of Object.entries(headers)) cacheHeaders.set(name, value);
      },
    },
  });
  // The page checks the verified user and profile. Refresh before next-intl
  // builds its forwarded request headers so the page receives the new cookies.
  await client.auth.getClaims();
  const response = localize(request);
  for (const {name, value, options} of outgoing) response.cookies.set(name, value, options);
  cacheHeaders.forEach((value, name) => response.headers.set(name, value));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
