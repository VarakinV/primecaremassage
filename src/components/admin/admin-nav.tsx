"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  CalendarX,
  CalendarCheck,
  Layers,
  LayoutDashboard,
  Percent,
  ScrollText,
  Sparkles,
  Users,
} from "lucide-react";

const items = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/client", label: "Clients", icon: Users },
  { href: "/admin/bookings", label: "Bookings", icon: CalendarCheck },
  { href: "/admin/services", label: "Services", icon: Sparkles },
  { href: "/admin/service-categories", label: "Service categories", icon: Layers },
  { href: "/admin/staff", label: "Therapists", icon: Users },
  { href: "/admin/availability", label: "Availability", icon: CalendarDays },
  { href: "/admin/blackouts", label: "Blackouts", icon: CalendarX },
  { href: "/admin/taxes", label: "Taxes", icon: Percent },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText },
];

export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin" className="flex flex-col gap-0.5">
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
