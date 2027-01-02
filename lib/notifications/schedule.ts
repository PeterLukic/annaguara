import "server-only";

import {after} from "next/server";
import {dispatchNotifications} from "./dispatch";

// A best-effort start after the response. The outbox keeps anything this run misses.
export function scheduleNotificationDispatch() {
  try {
    after(async () => { await dispatchNotifications(); });
  } catch {
    console.error(JSON.stringify({event: "notification.dispatch.unscheduled"}));
  }
}
