import { ArrowUp, Mail, MapPin, Phone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Eyebrow } from "@/components/ui/section-title";
import { bookingHref, mainNav, siteConfig } from "@/lib/site-config";
import { services } from "@/lib/services";

const year = new Date().getFullYear();

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-olive-deep text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-white/5 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -bottom-40 h-[420px] w-[420px] rounded-full bg-gold/20 blur-3xl"
      />

      <Container className="relative">
        <div className="flex flex-col gap-8 border-b border-white/10 py-16 lg:flex-row lg:items-center lg:justify-between lg:py-20">
          <div className="max-w-xl">
            <Eyebrow tone="light" className="mb-5">
              Book your visit
            </Eyebrow>
            <h2 className="section-title text-white">
              Ready for a moment of calm? Let&apos;s get you scheduled.
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ButtonLink href={bookingHref} variant="light" size="lg">
              Book Appointment
            </ButtonLink>
            <a
              href={siteConfig.contact.phoneHref}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-4 text-base font-medium transition-colors hover:border-white/50 hover:bg-white/10"
            >
              <Phone className="h-4 w-4" aria-hidden />
              {siteConfig.contact.phoneDisplay}
            </a>
          </div>
        </div>

        <div className="grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div>
            <Link href="/" aria-label={`${siteConfig.name} — home`} className="inline-block">
              <Image
                src="/images/primecare-logo.png"
                alt={siteConfig.name}
                width={720}
                height={134}
                className="h-11 w-auto"
              />
            </Link>
            <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-white/70">
              A small massage therapy clinic in SE Calgary, offering personalized treatment and a
              relaxing sauna experience in a calm, welcoming space.
            </p>
          </div>

          <nav aria-label="Footer navigation">
            <h3 className="text-sm font-semibold tracking-[0.14em] text-white/50 uppercase">
              Explore
            </h3>
            <ul className="mt-5 space-y-3 text-[15px]">
              {mainNav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-white/80 transition-colors hover:text-white">
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href={bookingHref}
                  className="text-white/80 transition-colors hover:text-white"
                >
                  Book Appointment
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy-policy"
                  className="text-white/80 transition-colors hover:text-white"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms-and-conditions"
                  className="text-white/80 transition-colors hover:text-white"
                >
                  Terms &amp; Conditions
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Our services">
            <h3 className="text-sm font-semibold tracking-[0.14em] text-white/50 uppercase">
              Services
            </h3>
            <ul className="mt-5 space-y-3 text-[15px]">
              {services.map((service) => (
                <li key={service.slug}>
                  <Link
                    href="/services"
                    className="text-white/80 transition-colors hover:text-white"
                  >
                    {service.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h3 className="text-sm font-semibold tracking-[0.14em] text-white/50 uppercase">
              Visit us
            </h3>
            <ul className="mt-5 space-y-4 text-[15px] text-white/80">
              <li className="flex gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden />
                <a
                  href={siteConfig.address.mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  {siteConfig.address.full}
                </a>
              </li>
              <li className="flex gap-3">
                <Phone className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden />
                <a href={siteConfig.contact.phoneHref} className="transition-colors hover:text-white">
                  {siteConfig.contact.phoneDisplay}
                </a>
              </li>
              <li className="flex gap-3">
                <Mail className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden />
                <a href={siteConfig.contact.emailHref} className="break-all transition-colors hover:text-white">
                  {siteConfig.contact.email}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-white/10 py-7 text-sm text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; {year} {siteConfig.name}. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <span>Follow us on social media — links coming soon.</span>
            <a
              href="#top"
              className="inline-flex items-center gap-2 transition-colors hover:text-white"
            >
              Back to top
              <ArrowUp className="h-4 w-4" aria-hidden />
            </a>
          </div>
        </div>
      </Container>
    </footer>
  );
}
