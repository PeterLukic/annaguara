import "server-only";

import type {ServerEnvironment} from "@/lib/server/environment";
import type {ContactFormInput} from "@/lib/validation/contact";

export async function sendContactNotification(input: ContactFormInput, transport: ServerEnvironment["email"]) {
  const live = transport.mode === "live";
  const message = {
    from: live ? transport.from : transport.sink,
    to: [live ? transport.to : transport.sink],
    reply_to: live ? input.email : transport.sink,
    subject: `AnnaGuara Contact: ${input.subject}`,
    text: [
      `Name: ${input.firstName} ${input.lastName}`,
      `Email: ${input.email}`,
      `Phone: ${input.phone || "Not provided"}`,
      `Subject: ${input.subject}`,
      "",
      "Message:",
      input.message,
    ].join("\n"),
  };

  // The capture belongs only to this request. A server-side test can inspect
  // the complete envelope without a shared mailbox or a second HTTP request.
  if (!live) return {ok: true, captured: message} as const;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${transport.apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": "AnnaGuara/1.0",
    },
    redirect: "error",
    cache: "no-store",
    body: JSON.stringify(message),
  });
  return {ok: response.ok} as const;
}
