import "server-only";

import {createHmac} from "node:crypto";
import {NextResponse} from "next/server";

import {sendContactNotification} from "@/lib/email/contact-email";
import {checkRateLimit} from "@/lib/security/rate-limit";
import {getServerEnvironment} from "@/lib/server/environment";
import {contactFormSchema} from "@/lib/validation/contact";

const RATE_LIMIT = {limit: 5, windowMs: 15 * 60 * 1000};

export async function sendContactRequest(request: Request) {
  const config = getServerEnvironment();
  if (!config) return NextResponse.json({code: "EMAIL_NOT_CONFIGURED"}, {status: 503});

  // Only the hosted ingress supplies a trusted client address.
  const clientIp = config.vercelHosted ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() : undefined;
  const limit = checkRateLimit(`contact:${clientIp || "shared"}`, RATE_LIMIT);
  if (!limit.allowed) {
    return NextResponse.json({code: "RATE_LIMITED"}, {
      status: 429, headers: {"Retry-After": String(limit.retryAfterSeconds)},
    });
  }

  try {
    const parsed = contactFormSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({code: "VALIDATION_ERROR"}, {status: 400});
    if (parsed.data.website) return NextResponse.json({success: true});

    const result = await sendContactNotification(parsed.data, config.email);
    if (!result.ok) return NextResponse.json({code: "EMAIL_ERROR"}, {status: 502});

    const response = NextResponse.json({success: true});
    const nonce = request.headers.get("x-annaguara-capture-nonce");
    if (result.captured && config.email.mode !== "live" && config.email.receiptKey && nonce && /^[a-f0-9-]{36}$/i.test(nonce)) {
      const {from, to, reply_to, subject, text} = result.captured;
      const receipt = createHmac("sha256", config.email.receiptKey)
        .update(JSON.stringify([nonce, from, to, reply_to, subject, text])).digest("hex");
      response.headers.set("X-AnnaGuara-Capture-Receipt", receipt);
      response.headers.set("Cache-Control", "no-store");
    }
    return response;
  } catch {
    // Keep the published contract for malformed JSON and transport exceptions.
    return NextResponse.json({code: "SERVER_ERROR"}, {status: 500});
  }
}
