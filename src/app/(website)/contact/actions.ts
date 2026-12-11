"use server";

import { Resend } from "resend";

import {
  CONTACT_INBOX,
  RECAPTCHA_ACTION,
  RECAPTCHA_MIN_SCORE,
  contactSchema,
  type ContactFormState,
} from "@/lib/contact";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function verifyRecaptcha(token: string): Promise<boolean> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) {
    console.error("RECAPTCHA_SECRET_KEY is not set");
    return false;
  }

  try {
    const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
      cache: "no-store",
    });
    if (!response.ok) return false;

    const data = (await response.json()) as {
      success?: boolean;
      score?: number;
      action?: string;
      "error-codes"?: string[];
    };

    if (!data.success) {
      console.error("reCAPTCHA verification failed", data["error-codes"]);
      return false;
    }
    if (data.action && data.action !== RECAPTCHA_ACTION) return false;
    if (typeof data.score === "number" && data.score < RECAPTCHA_MIN_SCORE) return false;
    return true;
  } catch (error) {
    console.error("reCAPTCHA verification error", error);
    return false;
  }
}

export async function submitContactForm(
  _prevState: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  // Honeypot: silently accept and discard bot submissions.
  const honeypot = formData.get("company");
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    return { status: "success", message: "Thanks! Your message has been sent." };
  }

  const parsed = contactSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    message: formData.get("message"),
    company: honeypot ?? undefined,
    recaptchaToken: formData.get("recaptchaToken"),
  });

  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      message: "Please fix the highlighted fields and try again.",
      fieldErrors: {
        firstName: flat.firstName,
        lastName: flat.lastName,
        email: flat.email,
        phone: flat.phone,
        message: flat.message,
      },
    };
  }

  const { firstName, lastName, email, phone, message, recaptchaToken } = parsed.data;

  const recaptchaOk = await verifyRecaptcha(recaptchaToken);
  if (!recaptchaOk) {
    return {
      status: "error",
      message: "We couldn't verify you're human. Please try again.",
    };
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY is not set");
    return {
      status: "error",
      message: "The form is temporarily unavailable. Please call us instead.",
    };
  }

  const from = process.env.RESEND_FROM ?? "PrimeCare Massage Website <onboarding@resend.dev>";
  const fullName = `${firstName} ${lastName}`.trim();
  const resend = new Resend(apiKey);

  const text = [
    `New message from the PrimeCare website contact form`,
    ``,
    `Name: ${fullName}`,
    `Email: ${email}`,
    `Phone: ${phone}`,
    ``,
    `Message:`,
    message,
  ].join("\n");

  const html = `
    <h2 style="font-family:Arial,sans-serif;font-size:18px;margin:0 0 16px;">New website enquiry</h2>
    <table cellpadding="6" cellspacing="0" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;">
      <tr><td style="color:#666;">Name</td><td>${escapeHtml(fullName)}</td></tr>
      <tr><td style="color:#666;">Email</td><td><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td></tr>
      <tr><td style="color:#666;">Phone</td><td><a href="tel:${escapeHtml(phone)}">${escapeHtml(phone)}</a></td></tr>
    </table>
    <p style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-wrap;margin:16px 0 0;">${escapeHtml(message)}</p>
  `;

  try {
    const { error } = await resend.emails.send({
      from,
      to: [CONTACT_INBOX],
      replyTo: email,
      subject: `Website enquiry from ${fullName}`,
      text,
      html,
    });

    if (error) {
      console.error("Resend error", error);
      return {
        status: "error",
        message: "Something went wrong while sending. Please call us instead.",
      };
    }
  } catch (error) {
    console.error("Resend exception", error);
    return {
      status: "error",
      message: "Something went wrong while sending. Please call us instead.",
    };
  }

  return {
    status: "success",
    message: "Thanks for reaching out! We'll get back to you as soon as possible.",
  };
}
