"use client";

import { CalendarCheck, Menu, Phone, UserRound, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Container } from "@/components/ui/container";
import { useSession } from "@/lib/auth/client";
import { bookingHref, mainNav, siteConfig } from "@/lib/site-config";

export function SiteHeader() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const signedIn = Boolean(session);
  const accountHref = signedIn ? "/portal" : "/login";
  const accountLabel = signedIn ? "My Account" : "Sign in";
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const closeMenu = () => setIsOpen(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div
        className={`transition-all duration-300 ${
          isScrolled || isOpen
            ? "border-b border-white/10 bg-ink/95 shadow-[0_12px_40px_-20px_rgba(0,0,0,0.6)] backdrop-blur-md"
            : "bg-gradient-to-b from-ink/70 to-transparent"
        }`}
      >
        <Container className="flex h-20 items-center justify-between gap-6 lg:h-24">
          <Link
            href="/"
            aria-label={`${siteConfig.name} — home`}
            className="relative shrink-0 rounded-md"
          >
            <Image
              src="/images/primecare-logo.png"
              alt={siteConfig.name}
              width={720}
              height={134}
              className="h-10 w-auto sm:h-11 lg:h-12"
              loading="eager"
            />
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
            {mainNav.map((item) => {
              const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={closeMenu}
                  className={`rounded-full px-4 py-2 text-[15px] font-medium transition-colors ${
                    isActive ? "bg-white/10 text-white" : "text-white/75 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href={siteConfig.contact.phoneHref}
              className="hidden items-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/40 hover:bg-white/10 md:inline-flex"
            >
              <Phone className="h-4 w-4" aria-hidden />
              <span className="sr-only">Call us: </span>
              {siteConfig.contact.phoneDisplay}
            </a>

            <Link
              href={accountHref}
              className="hidden items-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/40 hover:bg-white/10 md:inline-flex"
            >
              <UserRound className="h-4 w-4" aria-hidden />
              {accountLabel}
            </Link>

            <Link
              href={bookingHref}
              className="hidden items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-sage sm:inline-flex"
            >
              <CalendarCheck className="h-4 w-4 text-olive" aria-hidden />
              Book Appointment
            </Link>

            <button
              type="button"
              onClick={() => setIsOpen((open) => !open)}
              aria-expanded={isOpen}
              aria-controls="mobile-navigation"
              aria-label={isOpen ? "Close menu" : "Open menu"}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 text-white transition-colors hover:bg-white/10 lg:hidden"
            >
              {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </Container>
      </div>

      <div
        id="mobile-navigation"
        className={`h-[calc(100dvh-5rem)] overflow-y-auto border-b border-white/10 bg-ink ${isOpen ? "block" : "hidden"} lg:hidden`}
      >
        <Container className="flex flex-col gap-1 py-6">
          {mainNav.map((item) => {
            const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onClick={closeMenu}
                className={`flex items-center justify-between rounded-2xl px-4 py-3.5 text-lg font-medium transition-colors ${
                  isActive ? "bg-white/10 text-white" : "text-white/80 hover:bg-white/5 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <div className="mt-4 flex flex-col gap-3">
            <Link
              href={bookingHref}
              onClick={closeMenu}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3.5 text-base font-semibold text-ink"
            >
              <CalendarCheck className="h-5 w-5 text-olive" aria-hidden />
              Book Appointment
            </Link>
            <a
              href={siteConfig.contact.phoneHref}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 px-5 py-3.5 text-base font-medium text-white"
            >
              <Phone className="h-5 w-5" aria-hidden />
              {siteConfig.contact.phoneDisplay}
            </a>
            <Link
              href={accountHref}
              onClick={closeMenu}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-olive px-5 py-3.5 text-base font-semibold text-white"
            >
              <UserRound className="h-5 w-5" aria-hidden />
              {accountLabel}
            </Link>
            <a
              href={siteConfig.contact.emailHref}
              className="text-center text-sm text-white/70 underline-offset-4 hover:text-white hover:underline"
            >
              {siteConfig.contact.email}
            </a>
          </div>
        </Container>
      </div>
    </header>
  );
}
