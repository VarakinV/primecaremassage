import type { Metadata } from "next";
import { ArrowUpRight, Clock, Mail, MapPin, Navigation, Phone } from "lucide-react";

import { ContactForm } from "@/components/contact/contact-form";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { SectionTitle } from "@/components/ui/section-title";
import { siteConfig } from "@/lib/site-config";

const { address, contact, hours } = siteConfig;

export const metadata: Metadata = {
  title: "Contact & Booking",
  description: `Contact ${siteConfig.name} in SE Calgary to book a massage or sauna visit. ${address.full}. Phone: ${contact.phoneDisplay}.`,
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Contact & booking"
        title="Book your visit or ask us anything"
        lead="Send us a message and we'll get back to you as soon as possible — or call us directly and we'll find a time that works."
      />

      <section className="section-shell bg-cream">
        <Container>
          <div className="grid items-start gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
            <div>
              <SectionTitle
                eyebrow="Send a message"
                title="We'd love to hear from you"
                className="mb-6"
              />
              <ContactForm />
            </div>

            <aside className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <a
                  href={contact.phoneHref}
                  className="group rounded-2xl border border-line bg-white p-6 transition-colors hover:border-olive/30"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage text-olive">
                    <Phone className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="mt-4 block text-xs font-semibold tracking-[0.14em] text-muted uppercase">
                    Phone
                  </span>
                  <span className="mt-1 block text-[17px] font-semibold text-ink transition-colors group-hover:text-olive">
                    {contact.phoneDisplay}
                  </span>
                </a>

                <a
                  href={contact.emailHref}
                  className="group rounded-2xl border border-line bg-white p-6 transition-colors hover:border-olive/30"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sage text-olive">
                    <Mail className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="mt-4 block text-xs font-semibold tracking-[0.14em] text-muted uppercase">
                    Email
                  </span>
                  <span className="mt-1 block text-[15px] font-semibold break-all text-ink transition-colors group-hover:text-olive">
                    {contact.email}
                  </span>
                </a>
              </div>

              <div className="overflow-hidden rounded-2xl border border-line bg-white">
                <div className="flex items-start gap-4 p-6">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage text-olive">
                    <MapPin className="h-5 w-5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold tracking-[0.14em] text-muted uppercase">
                      Visit us
                    </span>
                    <p className="mt-1 text-[15px] leading-relaxed font-medium text-ink">
                      {address.street}
                      <br />
                      {address.city}, {address.region} {address.postalCode}
                    </p>
                    <a
                      href={address.mapsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-olive underline-offset-4 hover:underline"
                    >
                      Get directions
                      <ArrowUpRight className="h-4 w-4" aria-hidden />
                    </a>
                  </div>
                </div>
                <div className="relative h-56 w-full border-t border-line sm:h-64">
                  <iframe
                    title={`Map showing ${siteConfig.name} at ${address.full}`}
                    src={address.embedSrc}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="absolute inset-0 h-full w-full border-0"
                    allowFullScreen
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-sage/60 p-6">
                <div className="flex items-center gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-olive">
                    <Clock className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <span className="block text-xs font-semibold tracking-[0.14em] text-muted uppercase">
                      Opening hours
                    </span>
                    <span className="mt-1 block text-[15px] font-medium text-ink">
                      Hours coming soon
                    </span>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted">{hours.note}</p>
                <a
                  href={contact.phoneHref}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-olive underline-offset-4 hover:underline"
                >
                  <Navigation className="h-4 w-4" aria-hidden />
                  Call to confirm availability
                </a>
              </div>
            </aside>
          </div>
        </Container>
      </section>
    </>
  );
}
