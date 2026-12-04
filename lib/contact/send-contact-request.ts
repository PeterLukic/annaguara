import {NextResponse, type NextRequest} from "next/server";

import {sendContactNotification} from "@/lib/email/contact-email";
import {checkRateLimit} from "@/lib/security/rate-limit";
import {contactFormSchema} from "@/lib/validation/contact";

const RATE_LIMIT = {limit: 5, windowMs: 15 * 60 * 1000};

export async function sendContactRequest(request: NextRequest) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientKey = forwardedFor || request.headers.get("x-real-ip") || "unknown";
  const rateLimit = checkRateLimit(`contact:${clientKey}`, RATE_LIMIT);

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {code: "RATE_LIMITED"},
      {
        status: 429,
        headers: {"Retry-After": String(rateLimit.retryAfterSeconds)},
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({code: "INVALID_JSON"}, {status: 400});
  }

  const parsed = contactFormSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({code: "VALIDATION_ERROR"}, {status: 400});
  }

  // Quietly accept bot-filled honeypots without sending or storing their content.
  if (parsed.data.website) {
    return NextResponse.json({ok: true});
  }

  const result = await sendContactNotification(parsed.data);
  if (!result.ok) {
    return NextResponse.json({code: result.code}, {status: result.code === "EMAIL_NOT_CONFIGURED" ? 503 : 502});
  }

  return NextResponse.json({ok: true});
}
