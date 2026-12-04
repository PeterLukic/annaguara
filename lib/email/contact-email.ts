import {Resend} from "resend";

import type {ContactFormInput} from "@/lib/validation/contact";

type ContactEmailResult =
  | {ok: true; id: string | null}
  | {ok: false; code: "EMAIL_NOT_CONFIGURED" | "EMAIL_DELIVERY_FAILED"};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export async function sendContactNotification(input: ContactFormInput): Promise<ContactEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const adminEmail = process.env.ADMIN_EMAIL?.trim();

  if (!apiKey || !from || !adminEmail) {
    return {ok: false, code: "EMAIL_NOT_CONFIGURED"};
  }

  const resend = new Resend(apiKey);
  const fullName = `${input.firstName} ${input.lastName}`;

  const {data, error} = await resend.emails.send({
    from,
    to: [adminEmail],
    replyTo: input.email,
    subject: `[AnnaGuara] ${input.subject}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#493426;background:#fff8ee;padding:32px;border-radius:20px">
        <p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#9d6047;margin:0 0 12px">New contact message</p>
        <h1 style="font-family:Georgia,serif;font-size:30px;font-weight:400;margin:0 0 24px">${escapeHtml(input.subject)}</h1>
        <p><strong>From:</strong> ${escapeHtml(fullName)}</p>
        <p><strong>Email:</strong> ${escapeHtml(input.email)}</p>
        ${input.phone ? `<p><strong>Phone:</strong> ${escapeHtml(input.phone)}</p>` : ""}
        <div style="margin-top:24px;padding:20px;background:#ffffff;border-radius:14px;white-space:pre-wrap;line-height:1.6">${escapeHtml(input.message)}</div>
        <p style="font-size:12px;color:#78695f;margin-top:24px">Language: ${input.locale.toUpperCase()} · GDPR consent recorded in the request.</p>
      </div>
    `,
  });

  if (error) return {ok: false, code: "EMAIL_DELIVERY_FAILED"};
  return {ok: true, id: data?.id ?? null};
}
