import {createHash, timingSafeEqual} from "node:crypto";
import {dispatchNotifications} from "@/lib/notifications/dispatch";

export const maxDuration = 60;

const digest = (value: string) => createHash("sha256").update(value).digest();
const reply = (body: object, status: number) => Response.json(body, {status, headers: {"Cache-Control": "no-store"}});

// F3 selects the scheduler. Until then a trusted operator calls this route.
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.trim().length < 32) return reply({status: "unavailable"}, 503);
  const authorization = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(authorization), digest(`Bearer ${secret}`))) return reply({status: "unauthorized"}, 401);
  const result = await dispatchNotifications();
  return reply(result, result.status === "ok" || result.status === "paused" ? 200 : 503);
}
