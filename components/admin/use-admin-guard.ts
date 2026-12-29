"use client";

import {useEffect, useRef} from "react";
import {useRouter} from "@/i18n/navigation";
import {checkAdminAccess} from "@/lib/admin/actions";

// Check the current profile before applying a demo edit from an open admin page.
export function useAdminGuard() {
  const router = useRouter();
  const checking = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  return async () => {
    if (checking.current) return false;
    checking.current = true;
    try {
      const access = await checkAdminAccess();
      if (!mounted.current) return false;
      if (access === "staff") return true;
      router.replace({pathname: "/admin/login", query: access === "anonymous" ? {} : {status: access}});
    } catch {
      if (mounted.current) router.replace({pathname: "/admin/login", query: {status: "unavailable"}});
    } finally {
      checking.current = false;
    }
    return false;
  };
}
