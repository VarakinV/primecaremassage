"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarCheck,
  CalendarDays,
  CalendarClock,
  LayoutDashboard,
  UserRound,
} from "lucide-react";

const items = [
  { href: "/staff", label: "My Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/staff/bookings", label: "My bookings", icon: CalendarCheck },
  { href: "/staff/availability", label: "My availability", icon: CalendarDays },
  { href: "/staff/calendar", label: "Google Calendar", icon: CalendarClock },
  { href: "/staff/profile", label: "My profile", icon: UserRound },
];

export function StaffNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Staff" className="flex flex-col gap-0.5">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? "bg-white/10 text-white shadow-[inset_2px_0_0_var(--color-gold)]"
                : "text-cream/70 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
