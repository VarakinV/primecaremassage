import { ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { SectionTitle } from "@/components/ui/section-title";
import { bookingHref, siteConfig } from "@/lib/site-config";

const { address, contact, hours } = siteConfig;

export function LocationContact() {
  return (
    <section id="visit" className="section-shell scroll-mt-24 bg-cream">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
          <div>
            <SectionTitle
              eyebrow="Location & contact"
              title="Visit us in southeast Calgary"
              lead="Find us in Calgary's southeast. Reach out by phone or email to book a treatment or ask a question — we are happy to help."
            />

            <div className="mt-10 space-y-3">
              <a
                href={address.mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-4 rounded-2xl border border-line bg-white p-5 transition-colors hover:border-olive/30"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage text-olive">
                  <MapPin className="h-5 w-5" aria-hidden />
                </span>
                <span className="flex-1">
                  <span className="block text-xs font-semibold tracking-[0.14em] text-muted uppercase">
                    Address
                  </span>
                  <span className="mt-1 block text-[15px] leading-relaxed font-medium text-ink">
                    {address.street}
                    <br />
                    {address.city}, {address.region} {address.postalCode}
                  </span>
                </span>
                <ArrowUpRight
                  className="mt-1 h-4 w-4 text-muted transition-colors group-hover:text-olive"
                  aria-hidden
                />
              </a>

              <div className="grid gap-3 sm:grid-cols-2">
                <a
                  href={contact.phoneHref}
                  className="group flex items-start gap-4 rounded-2xl border border-line bg-white p-5 transition-colors hover:border-olive/30"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage text-olive">
                    <Phone className="h-5 w-5" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-xs font-semibold tracking-[0.14em] text-muted uppercase">
                      Phone
                    </span>
                    <span className="mt-1 block text-[15px] font-medium text-ink group-hover:text-olive">
                      {contact.phoneDisplay}
                    </span>
                  </span>
                </a>

                <a
                  href={contact.emailHref}
                  className="group flex items-start gap-4 rounded-2xl border border-line bg-white p-5 transition-colors hover:border-olive/30"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage text-olive">
                    <Mail className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold tracking-[0.14em] text-muted uppercase">
                      Email
                    </span>
                    <span className="mt-1 block text-[15px] font-medium break-all text-ink group-hover:text-olive">
                      {contact.email}
                    </span>
                  </span>
                </a>
              </div>

              <div className="rounded-2xl border border-line bg-sage/60 p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-olive">
                    <Clock className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <span className="block text-xs font-semibold tracking-[0.14em] text-muted uppercase">
                      Opening hours
                    </span>
                    <span className="mt-1 block text-[15px] font-medium text-ink">
                      {hours.isPlaceholder ? "Hours coming soon" : "Open by appointment"}
                    </span>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted">{hours.note}</p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href={bookingHref}>Book Appointment</ButtonLink>
              <a
                href={contact.phoneHref}
                className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-6 py-3.5 text-[15px] font-semibold text-ink transition-colors hover:border-olive hover:text-olive"
              >
                <Phone className="h-4 w-4" aria-hidden />
                Call us
              </a>
            </div>
          </div>

          <div className="flex flex-col overflow-hidden rounded-[2rem] border border-line bg-white">
            <div className="relative min-h-[300px] w-full flex-1 sm:min-h-[380px]">
              <iframe
                title={`Map showing ${siteConfig.name} at ${address.full}`}
                src={address.embedSrc}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="absolute inset-0 h-full w-full border-0"
                allowFullScreen
              />
            </div>
            <div className="flex shrink-0 flex-col gap-3 border-t border-line p-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted">Serving southeast Calgary and the surrounding area.</p>
              <Link
                href={address.mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-olive underline-offset-4 hover:underline"
              >
                Open in Google Maps
                <ArrowUpRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
