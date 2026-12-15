import { Resend } from "resend";

export type OutboundEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export class EmailDeliveryError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(`Resend rejected the message (${code})`);
    this.name = "EmailDeliveryError";
    this.code = code.slice(0, 80);
  }
}

export async function sendEmail(message: OutboundEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;
  if (!apiKey || !from) {
    throw new Error("Resend is not configured (RESEND_API_KEY and RESEND_FROM are required)");
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from,
    to: [message.to],
    subject: message.subject,
    html: message.html,
    text: message.text,
  });

  if (error) {
    throw new EmailDeliveryError(error.name);
  }
}
