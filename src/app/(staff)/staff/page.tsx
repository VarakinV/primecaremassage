import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { StaffNoProfile } from "@/components/staff/staff-no-profile";
import { requireRole } from "@/lib/modules/auth/guards";
import {
  getStaffCalendarStatus,
  getStaffProfileForUser,
  listStaffAvailability,
  listStaffBookings,
  splitStaffBookings,
} from "@/lib/modules/staff/staff-portal";

export default function StaffHomePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading your workspace…</p>}>
      <StaffHomeData />
    </Suspense>
  );
}

async function StaffHomeData() {
  await connection();
  const context = await requireRole(["STAFF", "ADMIN"], "/staff");
  const staff = await getStaffProfileForUser(context.user.id);
  if (!staff) return <StaffNoProfile />;

  const [bookings, availability, calendar] = await Promise.all([
    listStaffBookings(staff.id),
    listStaffAvailability(staff.id),
    getStaffCalendarStatus(staff.id),
  ]);

  const { upcoming } = splitStaffBookings(bookings);
  const services = staff.services.filter((assignment) => assignment.service.isActive);

  const cards = [
    {
      href: "/staff/bookings",
      title: "My bookings",
      body: `${upcoming.length} upcoming appointment${upcoming.length === 1 ? "" : "s"} assigned to you.`,
    },
    {
      href: "/staff/availability",
      title: "My availability",
      body:
        availability.length === 0
          ? "Following the clinic's default opening hours. Set your own weekly hours and time off."
          : `${availability.length} recurring availability window${availability.length === 1 ? "" : "s"} configured.`,
    },
    {
      href: "/staff/calendar",
      title: "Google Calendar",
      body:
        calendar?.status === "CONNECTED"
          ? "Connected. Busy times are blocked from online booking."
          : calendar?.status === "RECONNECT_REQUIRED"
            ? "Reconnection required to keep busy-time checks working."
            : "Not connected. Connect to block your busy times from booking.",
    },
    {
      href: "/staff/profile",
      title: "My profile",
      body: `${services.length} assigned service${services.length === 1 ? "" : "s"} on your public therapist profile.`,
    },
  ];

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold text-ink">Welcome, {staff.displayName}</h1>
      <p className="mt-1 text-sm text-muted">Your appointments, availability, and calendar in one place.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-2xl border border-line bg-white p-6 transition-colors hover:border-olive"
          >
            <h2 className="font-semibold text-ink">{card.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{card.body}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
