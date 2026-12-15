import { EmailDeliveryError, sendEmail } from "@/lib/modules/integrations/resend/send-email";
import { formatInstantInTimeZone } from "@/lib/modules/booking/clinic-time";
import { prisma } from "@/lib/db/prisma";
import { siteConfig } from "@/lib/site-config";
import type { Booking, BookingTaxSnapshot, ClinicSettings } from "@/generated/prisma/client";

export type BookingEmailSnapshot = Booking & { taxSnapshots: BookingTaxSnapshot[] };

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function money(value: string | number) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number(value));
}

function taxHtml(booking: BookingEmailSnapshot) {
  if (booking.taxSnapshots.length === 0) return "<li>No tax</li>";
  return booking.taxSnapshots
    .map((tax) => `<li>${escapeHtml(tax.name)} (${escapeHtml(tax.ratePercent.toString())}%): ${escapeHtml(money(tax.amountCad.toString()))}</li>`)
    .join("");
}

function bookingPageUrl() {
  const origin = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_SITE_URL;
  if (!origin) return "/book";
  return new URL("/book", origin).toString();
}

function bookingSummaryText(booking: BookingEmailSnapshot, settings: ClinicSettings) {
  return [
    `Booking: ${booking.bookingNumber}`,
    `Service: ${booking.serviceNameSnapshot}`,
    `Therapist: ${booking.staffNameSnapshot}`,
    `When: ${formatInstantInTimeZone(booking.startsAt, settings.timezone)}`,
    `Duration: ${booking.durationMinutesSnapshot} minutes`,
    `Subtotal: ${money(booking.subtotalCad.toString())}`,
    `Tax: ${money(booking.taxTotalCad.toString())}`,
    `Total: ${money(booking.totalCad.toString())}`,
  ].join("\n");
}

function bookingSummaryHtml(booking: BookingEmailSnapshot, settings: ClinicSettings) {
  const rows = [
    ["Booking", booking.bookingNumber],
    ["Service", booking.serviceNameSnapshot],
    ["Therapist", booking.staffNameSnapshot],
    ["When", formatInstantInTimeZone(booking.startsAt, settings.timezone)],
    ["Duration", `${booking.durationMinutesSnapshot} minutes`],
    ["Subtotal", money(booking.subtotalCad.toString())],
    ["Tax", money(booking.taxTotalCad.toString())],
    ["Total", money(booking.totalCad.toString())],
  ];
  return `<table cellpadding="6" cellspacing="0" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;">${rows
    .map(([label, value]) => `<tr><td style="color:#666;">${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`)
    .join("")}</table><p style="font-family:Arial,sans-serif;font-size:14px;">Taxes:<ul>${taxHtml(booking)}</ul></p>`;
}

export function clientBookingConfirmation(
  booking: BookingEmailSnapshot,
  settings: ClinicSettings,
  manageUrl: string,
) {
  return {
    to: booking.clientEmailSnapshot,
    subject: `Booking confirmed: ${booking.bookingNumber}`,
    text: `Your appointment is confirmed.\n\n${bookingSummaryText(booking, settings)}\n\nManage your booking: ${manageUrl}`,
    html: `<div style="font-family:Arial,sans-serif;color:#222;line-height:1.5;"><h2>Your appointment is confirmed</h2>${bookingSummaryHtml(booking, settings)}<p><a href="${escapeHtml(manageUrl)}">View or cancel your booking</a></p><p style="font-size:13px;color:#666;">Online cancellation is available until ${settings.cancellationCutoffHours} hours before the appointment. To change the time, cancel and book again.</p></div>`,
  };
}

export function clinicNewBookingNotification(booking: BookingEmailSnapshot, settings: ClinicSettings, to: string) {
  return {
    to,
    subject: `New booking: ${booking.clientNameSnapshot}`,
    text: `A new booking was created.\n\n${bookingSummaryText(booking, settings)}\nClient: ${booking.clientNameSnapshot}\nEmail: ${booking.clientEmailSnapshot}\nPhone: ${booking.clientPhoneSnapshot ?? "Not provided"}`,
    html: `<div style="font-family:Arial,sans-serif;color:#222;line-height:1.5;"><h2>New booking</h2>${bookingSummaryHtml(booking, settings)}<p>Client: ${escapeHtml(booking.clientNameSnapshot)}<br>Email: ${escapeHtml(booking.clientEmailSnapshot)}<br>Phone: ${escapeHtml(booking.clientPhoneSnapshot ?? "Not provided")}</p></div>`,
  };
}

export function clientBookingUpdated(booking: BookingEmailSnapshot, settings: ClinicSettings, to: string) {
  return {
    to,
    subject: `Booking updated: ${booking.bookingNumber}`,
    text: `Your booking details have been updated.\n\n${bookingSummaryText(booking, settings)}\n\nIf you need to cancel, use the manage link in your original confirmation email. Online rescheduling is not available; cancel and book a new time.`,
    html: `<div style="font-family:Arial,sans-serif;color:#222;line-height:1.5;"><h2>Your booking details were updated</h2>${bookingSummaryHtml(booking, settings)}<p>If you need to cancel, use the manage link in your original confirmation email. Online rescheduling is not available; cancel and book a new time.</p></div>`,
  };
}

export function clientBookingCancellation(booking: BookingEmailSnapshot, settings: ClinicSettings, to: string) {
  return {
    to,
    subject: `Booking cancelled: ${booking.bookingNumber}`,
    text: `Your appointment has been cancelled.\n\n${bookingSummaryText(booking, settings)}\n\nTo book another time, visit ${bookingPageUrl()}.`,
    html: `<div style="font-family:Arial,sans-serif;color:#222;line-height:1.5;"><h2>Your appointment has been cancelled</h2>${bookingSummaryHtml(booking, settings)}<p>To book another time, visit <a href="${escapeHtml(bookingPageUrl())}">our booking page</a>.</p></div>`,
  };
}

export function clinicCancellationNotification(booking: BookingEmailSnapshot, settings: ClinicSettings, to: string) {
  return {
    to,
    subject: `Booking cancelled: ${booking.bookingNumber}`,
    text: `A booking was cancelled.\n\n${bookingSummaryText(booking, settings)}\nClient: ${booking.clientNameSnapshot}\nEmail: ${booking.clientEmailSnapshot}`,
    html: `<div style="font-family:Arial,sans-serif;color:#222;line-height:1.5;"><h2>Booking cancelled</h2>${bookingSummaryHtml(booking, settings)}<p>Client: ${escapeHtml(booking.clientNameSnapshot)}<br>Email: ${escapeHtml(booking.clientEmailSnapshot)}</p></div>`,
  };
}

export function staffNewBookingNotification(booking: BookingEmailSnapshot, settings: ClinicSettings, to: string) {
  return {
    to,
    subject: `New appointment: ${booking.clientNameSnapshot}`,
    text: `A new appointment has been booked with you.\n\n${bookingSummaryText(booking, settings)}\nClient: ${booking.clientNameSnapshot}\nPhone: ${booking.clientPhoneSnapshot ?? "Not provided"}\nEmail: ${booking.clientEmailSnapshot}`,
    html: `<div style="font-family:Arial,sans-serif;color:#222;line-height:1.5;"><h2>New appointment with you</h2>${bookingSummaryHtml(booking, settings)}<p>Client: ${escapeHtml(booking.clientNameSnapshot)}<br>Phone: ${escapeHtml(booking.clientPhoneSnapshot ?? "Not provided")}<br>Email: ${escapeHtml(booking.clientEmailSnapshot)}</p></div>`,
  };
}

export function staffCancellationNotification(booking: BookingEmailSnapshot, settings: ClinicSettings, to: string) {
  return {
    to,
    subject: `Appointment cancelled: ${booking.bookingNumber}`,
    text: `An appointment with you has been cancelled.\n\n${bookingSummaryText(booking, settings)}\nClient: ${booking.clientNameSnapshot}`,
    html: `<div style="font-family:Arial,sans-serif;color:#222;line-height:1.5;"><h2>Appointment cancelled</h2>${bookingSummaryHtml(booking, settings)}<p>Client: ${escapeHtml(booking.clientNameSnapshot)}</p></div>`,
  };
}

export function clientBookingReminder(
  booking: BookingEmailSnapshot,
  settings: ClinicSettings,
  window: "24h" | "2h",
) {
  const lead = window === "24h" ? "24 hours" : "2 hours";
  const address = siteConfig.address.full;
  const phone = siteConfig.contact.phoneDisplay;
  return {
    to: booking.clientEmailSnapshot,
    subject: `Appointment reminder: ${booking.serviceNameSnapshot}`,
    text: `This is a reminder that your appointment is in ${lead}.\n\n${bookingSummaryText(booking, settings)}\n\n${address}\nPhone: ${phone}\n\nPayment is collected at the clinic. To change or cancel, use the link in your confirmation email or call the clinic.`,
    html: `<div style="font-family:Arial,sans-serif;color:#222;line-height:1.5;"><h2>Appointment reminder</h2><p>Your appointment is in ${escapeHtml(lead)}.</p>${bookingSummaryHtml(booking, settings)}<p>${escapeHtml(address)}<br>Phone: ${escapeHtml(phone)}</p><p style="font-size:13px;color:#666;">Payment is collected at the clinic. To change or cancel, use the link in your confirmation email or call the clinic.</p></div>`,
  };
}

export async function deliverBookingEmail(notificationId: string, message: { to: string; subject: string; html: string; text: string }) {
  try {
    await sendEmail(message);
    await prisma.emailNotificationLog.update({
      where: { id: notificationId },
      data: { status: "SENT", sentAt: new Date(), attempts: { increment: 1 }, lastErrorCode: null },
    });
    return true;
  } catch (error) {
    await prisma.emailNotificationLog.update({
      where: { id: notificationId },
      data: {
        status: "FAILED",
        attempts: { increment: 1 },
        lastErrorCode: error instanceof EmailDeliveryError
          ? error.code
          : error instanceof Error
            ? error.name.slice(0, 80)
            : "UnknownError",
      },
    });
    return false;
  }
}
