import { sendEmail } from "@/lib/modules/integrations/resend/send-email";

const BRAND = "PrimeCare Massage Therapy";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function actionEmailHtml(heading: string, intro: string, url: string, buttonLabel: string) {
  const safeUrl = escapeHtml(url);
  return `
    <div style="font-family:Arial,sans-serif;font-size:15px;color:#222;line-height:1.5;">
      <h2 style="font-size:18px;margin:0 0 16px;">${escapeHtml(heading)}</h2>
      <p style="margin:0 0 20px;">${escapeHtml(intro)}</p>
      <p style="margin:0 0 20px;"><a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#222;color:#fff;text-decoration:none;border-radius:4px;">${escapeHtml(buttonLabel)}</a></p>
      <p style="margin:0;font-size:13px;color:#666;">If the button does not work, copy this link into your browser:<br>${safeUrl}</p>
      <p style="margin:20px 0 0;font-size:13px;color:#666;">If you did not request this, you can ignore this email.</p>
    </div>
  `;
}

export async function sendVerificationEmail(to: string, url: string) {
  await sendEmail({
    to,
    subject: `Verify your email for ${BRAND}`,
    html: actionEmailHtml(
      "Verify your email address",
      "Thanks for creating an account. Confirm your email address to finish setting up your account.",
      url,
      "Verify email",
    ),
    text: `Thanks for creating an account with ${BRAND}.\n\nVerify your email address: ${url}\n\nIf you did not request this, you can ignore this email.`,
  });
}

export async function sendPasswordResetEmail(to: string, url: string) {
  await sendEmail({
    to,
    subject: `Reset your password for ${BRAND}`,
    html: actionEmailHtml(
      "Reset your password",
      "We received a request to reset the password for your account.",
      url,
      "Reset password",
    ),
    text: `We received a request to reset your ${BRAND} password.\n\nReset your password: ${url}\n\nIf you did not request this, you can ignore this email.`,
  });
}
