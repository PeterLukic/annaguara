import { NextResponse } from "next/server";
import { contactFormSchema } from "@/lib/validation/contact";

export async function POST(request: Request) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const to = process.env.ADMIN_EMAIL;

  // Check email configuration without exposing secrets
  if (!apiKey || !from || !to) {
    console.error("Contact email configuration missing:", {
      RESEND_API_KEY: Boolean(apiKey),
      EMAIL_FROM: Boolean(from),
      ADMIN_EMAIL: Boolean(to),
    });

    return NextResponse.json(
      { code: "EMAIL_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  try {
    // Read submitted form data
    const body = await request.json();

    // Validate form data
    const result = contactFormSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const data = result.data;

    // Honeypot spam protection
    if (data.website) {
      return NextResponse.json({ success: true });
    }

    // Send email through Resend
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "AnnaGuara/1.0",
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: data.email,
        subject: `AnnaGuara Contact: ${data.subject}`,
        text: [
          `Name: ${data.firstName} ${data.lastName}`,
          `Email: ${data.email}`,
          `Phone: ${data.phone || "Not provided"}`,
          `Subject: ${data.subject}`,
          "",
          "Message:",
          data.message,
        ].join("\n"),
      }),
    });

    // Handle Resend errors
    if (!response.ok) {
      console.error("Resend email delivery failed:", {
        status: response.status,
      });

      return NextResponse.json(
        { code: "EMAIL_ERROR" },
        { status: 502 }
      );
    }

    // Email accepted by Resend
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(
      "Contact form server error:",
      error instanceof Error ? error.name : "Unknown error"
    );

    return NextResponse.json(
      { code: "SERVER_ERROR" },
      { status: 500 }
    );
  }
}