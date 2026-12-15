"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";

import { siteConfig } from "@/lib/site-config";
import { UserMenu } from "@/components/admin/user-menu";
import { AdminNav } from "@/components/admin/admin-nav";

import { StaffNav } from "./staff-nav";

export function StaffChrome({
  user,
  isAdmin,
  children,
}: {
  user: { name: string; email: string; avatarUrl?: string | null };
  isAdmin: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="min-h-screen bg-cream lg:flex">
      <aside className="hidden bg-olive-deep text-cream lg:flex lg:w-64 lg:shrink-0 lg:flex-col">
        <SidebarBrand />
        <div className="flex-1 px-3 pb-3">
          {isAdmin ? (
            <>
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/40">Clinic settings</p>
              <AdminNav />
            </>
          ) : null}
          <p className={`px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/40 ${isAdmin ? "mt-4" : ""}`}>
            {isAdmin ? "My workspace" : "Workspace"}
          </p>
          <StaffNav />
        </div>
      </aside>

      <div className={`fixed inset-0 z-40 lg:hidden ${open ? "" : "pointer-events-none"}`}>
        <div
          aria-hidden
          onClick={() => setOpen(false)}
          className={`absolute inset-0 bg-ink/50 transition-opacity duration-200 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Staff menu"
          aria-hidden={!open}
          inert={!open}
          className={`absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-olive-deep text-cream shadow-2xl transition-transform duration-200 ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex items-start justify-between px-4 py-4">
            <SidebarBrand />
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="rounded-lg p-2 text-cream/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-3 pb-6">
            {isAdmin ? (
              <>
                <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/40">Clinic settings</p>
                <AdminNav onNavigate={() => setOpen(false)} />
              </>
            ) : null}
            <p className={`px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/40 ${isAdmin ? "mt-4" : ""}`}>
              {isAdmin ? "My workspace" : "Workspace"}
            </p>
            <StaffNav onNavigate={() => setOpen(false)} />
          </div>
          <div className="border-t border-white/10 px-5 py-4">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <p className="truncate text-xs text-cream/50">{user.email}</p>
          </div>
        </div>
      </div>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-2.5 lg:px-8">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-2 text-ink transition-colors hover:bg-cream lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
            <span className="text-sm font-semibold text-ink lg:hidden">Staff portal</span>
          </div>
          <UserMenu name={user.name} email={user.email} avatarUrl={user.avatarUrl} />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-6 sm:px-8">{children}</main>
      </div>
    </div>
  );
}

function SidebarBrand() {
  return (
    <Link href="/" className="inline-flex flex-col gap-1.5 px-5 py-5" aria-label={`${siteConfig.name} — home`}>
      <Image
        src="/images/primecare-logo.png"
        alt={siteConfig.name}
        width={720}
        height={134}
        className="h-9 w-auto"
        priority
      />
      <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cream/50">Staff portal</span>
    </Link>
  );
}
