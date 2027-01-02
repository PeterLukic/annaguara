import "server-only";

import {randomUUID} from "node:crypto";
import type {ServerEnvironment} from "@/lib/server/environment";
import type {ContactFormInput} from "@/lib/validation/contact";
import {sendWithResend, type EmailMessage} from "./transport";

// Contact enquiries are sent immediately and never stored. The log and provider tags hold a random
// reference, the outcome and the provider ID, which F3 can match to delivery events.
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
  } satisfies EmailMessage;

  // The capture belongs only to this request. A server-side test can inspect
  // the complete envelope without a shared mailbox or a second HTTP request.
  if (!live) return {ok: true, captured: message} as const;

  const contactId = randomUUID();
  const result = await sendWithResend(transport, {
    ...message, tags: [{name: "kind", value: "contact_request"}, {name: "contact_id", value: contactId}],
  }, `contact-${contactId}`);
  const accepted = result.outcome === "accepted";
  console[accepted ? "info" : "error"](JSON.stringify({
    event: "contact.email", contactId, outcome: result.outcome,
    ...(accepted ? {providerId: result.providerId} : {code: result.code, status: result.status}),
  }));
  if (accepted) return {ok: true} as const;
  // Keep the published contract: a transport exception maps to 500, a refusal to 502 and any 2xx to
  // success. Reporting an unreadable 2xx as an error would invite a duplicate enquiry.
  if (result.status === null) throw new Error("Contact transport unavailable");
  return {ok: result.status < 300} as const;
}
