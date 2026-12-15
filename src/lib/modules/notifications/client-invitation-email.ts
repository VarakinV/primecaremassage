import { sendEmail, type OutboundEmail } from "@/lib/modules/integrations/resend/send-email";

const brand = "PrimeCare Massage Therapy";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildClientInvitationEmail(to: string, firstName: string, url: string): OutboundEmail {
  const greeting = firstName.trim() ? `Hello ${firstName.trim()},` : "Hello,";
  const safeGreeting = escapeHtml(greeting);
  const safeUrl = escapeHtml(url);

  return {
    to,
    subject: `Set up your ${brand} account`,
    html: `
      <div style="font-family:Arial,sans-serif;font-size:15px;color:#222;line-height:1.5;">
        <h2 style="font-size:18px;margin:0 0 16px;">${escapeHtml(brand)} account invitation</h2>
        <p style="margin:0 0 16px;">${safeGreeting}</p>
        <p style="margin:0 0 20px;">The clinic invited you to set up an account. Your email address is already filled in. Choose a password to manage your bookings.</p>
        <p style="margin:0 0 20px;"><a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#596047;color:#fff;text-decoration:none;border-radius:999px;">Set up account</a></p>
        <p style="margin:0;font-size:13px;color:#666;">This invitation expires in 7 days. If you did not expect it, you can ignore this email.</p>
        <p style="margin:20px 0 0;font-size:13px;color:#666;">If the button does not work, copy this link into your browser:<br>${safeUrl}</p>
      </div>
    `,
    text: `${greeting}\n\nThe clinic invited you to set up a ${brand} account. Your email address is already filled in. Choose a password to manage your bookings.\n\nSet up account: ${url}\n\nThis invitation expires in 7 days. If you did not expect it, you can ignore this email.`,
  };
}

export async function sendClientInvitationEmail(to: string, firstName: string, url: string) {
  await sendEmail(buildClientInvitationEmail(to, firstName, url));
}
