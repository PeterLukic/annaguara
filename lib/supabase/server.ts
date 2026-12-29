import "server-only";

import {createServerClient} from "@supabase/ssr";
import {cookies} from "next/headers";
import {getSupabaseConfig} from "./config";

export async function getServerClient({writeCookies = false} = {}) {
  const config = getSupabaseConfig();
  if (!config) return null;
  const jar = await cookies();
  return createServerClient(config.url, config.key, {
    global: {fetch: (input, init) => fetch(input, {...init, cache: "no-store"})},
    cookies: {
      getAll: () => jar.getAll(),
      setAll(updates) {
        // Proxy forwards refreshed cookies to the page. Actions can also write them.
        if (writeCookies) for (const {name, value, options} of updates) jar.set(name, value, options);
      },
    },
  });
}
