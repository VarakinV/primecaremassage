import type { Metadata } from "next";
import { BookOpen, Clock, Phone, Sparkles, Tag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Eyebrow, SectionTitle } from "@/components/ui/section-title";
import { bookingHref, siteConfig } from "@/lib/site-config";
import { services, sessionLengths } from "@/lib/services";

export const metadata: Metadata = {
  title: "Massage Services & Pricing",
  description: `Explore massage therapy services at ${siteConfig.name} in SE Calgary: therapeutic, manual lymph drainage, cupping, deep tissue, hot stone, and prenatal massage, in 60 and 90 minute sessions.`,
  alternates: { canonical: "/services" },
};

const goodToKnow = [
  "Every session includes a short consultation before treatment begins.",
  "Pressure and techniques are adjusted to your comfort throughout.",
  "Both a male and a female therapist are available.",
  "The sauna can be added to any visit.",
];

function hasPublishedPrices(prices: (string | null)[]) {
  return prices.some((price) => price !== null);
}

function PriceValue({ price }: { price: string | null }) {
  if (price) {
    return <span className="font-semibold text-ink">{price}</span>;
  }

  return (
    <>
      <span aria-hidden className="text-muted">
        TBD
      </span>
      <span className="sr-only">Price to be confirmed</span>
    </>
  );
}

export default function ServicesPage() {
  return (
    <>
      <PageHero
        eyebrow="Services & pricing"
        title="Massage therapy services"
        lead="Six focused treatments, each available in 60 and 90 minute sessions. Every appointment is shaped around how your body feels and what you want to achieve."
      >
        <div className="flex flex-wrap items-center gap-3">
          <ButtonLink href={bookingHref} variant="light" size="lg">
            Book Appointment
          </ButtonLink>
          <a
            href={siteConfig.contact.phoneHref}
            className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-4 text-base font-medium text-white transition-colors hover:border-white/50 hover:bg-white/10"
          >
            <Phone className="h-4 w-4" aria-hidden />
            {siteConfig.contact.phoneDisplay}
          </a>
        </div>
      </PageHero>

      <div className="border-b border-line bg-cream">
        <Container className="flex flex-wrap items-center gap-2 py-5">
          <span className="mr-1 text-xs font-semibold tracking-[0.14em] text-muted uppercase">
            Jump to
          </span>
          {services.map((service) => (
            <a
              key={service.slug}
              href={`#${service.slug}`}
              className="rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-medium text-ink transition-colors hover:border-olive/40 hover:text-olive"
            >
              {service.name}
            </a>
          ))}
        </Container>
      </div>

      <section className="section-shell bg-cream">
        <Container>
          <SectionTitle
            eyebrow="Our treatments"
            title="Find the treatment that fits"
            lead="Each service can be adapted to your goals, from targeted relief to a deeply relaxing session. Browse the treatments below, then check session lengths and pricing."
          />

          <ul className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {services.map((service, index) => {
              const Icon = service.icon;
              const pricingReady = hasPublishedPrices(Object.values(service.prices));

              return (
                <li
                  key={service.slug}
                  id={service.slug}
                  className="h-full scroll-mt-28"
                >
                  <article className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-olive/10 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-olive/25 hover:shadow-[0_30px_60px_-35px_rgba(88,94,72,0.6)]">
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <Image
                        src={service.image}
                        alt={service.imageIsPlaceholder ? "" : service.imageAlt}
                        aria-hidden={service.imageIsPlaceholder || undefined}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      {service.imageIsPlaceholder ? (
                        <span className="absolute top-4 left-4 rounded-full bg-white/90 px-3 py-1 text-xs font-medium tracking-wide text-muted backdrop-blur">
                          Photo coming soon
                        </span>
                      ) : null}
                      <span className="absolute top-4 right-4 rounded-full bg-ink/50 px-3 py-1 text-xs font-semibold tracking-[0.14em] text-white backdrop-blur">
                        0{index + 1}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col px-6 pb-6">
                      <span className="relative z-10 -mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-olive text-white shadow-lg shadow-olive/30 transition-colors group-hover:bg-olive-deep">
                        <Icon className="h-6 w-6" aria-hidden />
                      </span>

                      <h3 className="mt-4 font-display text-xl font-semibold text-ink">
                        {service.name}
                      </h3>
                      <p className="mt-3 leading-relaxed text-muted">{service.summary}</p>
                      <p className="mt-2 text-sm leading-relaxed text-muted/90">{service.detail}</p>

                      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 text-sm text-muted">
                        <span className="inline-flex items-center gap-2">
                          <Clock className="h-4 w-4 text-olive" aria-hidden />
                          60 &amp; 90 min
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <Tag className="h-4 w-4 text-olive" aria-hidden />
                          {pricingReady ? "See pricing" : "Pricing to be confirmed"}
                        </span>
                      </div>

                      <Link
                        href={bookingHref}
                        className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-olive underline-offset-4 hover:underline"
                      >
                        Book this treatment
                        <span aria-hidden>&rarr;</span>
                      </Link>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>

          <p className="mt-10 text-center text-sm text-muted">
            Not sure which treatment fits?{" "}
            <Link href="/contact" className="font-semibold text-olive underline-offset-4 hover:underline">
              Ask us when you book
            </Link>
            .
          </p>
        </Container>
      </section>

      <section id="pricing" className="section-shell scroll-mt-24 bg-sand">
        <Container>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-14">
            <div className="min-w-0">
              <SectionTitle
                eyebrow="Durations & pricing"
                title="Session lengths and rates"
                lead="Every treatment is available in 60 and 90 minute sessions. Final rates are being confirmed, so prices are shown as TBD for now."
              />

              <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-white">
                <ul className="divide-y divide-line md:hidden">
                  {services.map((service) => (
                    <li key={service.slug} className="p-5">
                      <p className="font-medium text-ink">{service.name}</p>
                      <dl className="mt-3 grid grid-cols-2 gap-3">
                        {sessionLengths.map((length) => (
                          <div
                            key={length.key}
                            className="rounded-xl bg-sage/50 px-3 py-2.5"
                          >
                            <dt className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">
                              {length.label}
                            </dt>
                            <dd className="mt-1 text-[15px]">
                              <PriceValue price={service.prices[length.key]} />
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </li>
                  ))}
                </ul>

                <table className="hidden w-full text-left md:table">
                  <caption className="sr-only">
                    Massage therapy treatments with 60 and 90 minute session pricing
                  </caption>
                  <thead>
                    <tr className="border-b border-line bg-sage/70">
                      <th
                        scope="col"
                        className="px-6 py-4 text-xs font-semibold tracking-[0.14em] text-muted uppercase"
                      >
                        Treatment
                      </th>
                      {sessionLengths.map((length) => (
                        <th
                          key={length.key}
                          scope="col"
                          className="px-6 py-4 text-right text-xs font-semibold tracking-[0.14em] text-muted uppercase"
                        >
                          {length.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {services.map((service) => (
                      <tr
                        key={service.slug}
                        className="border-b border-line transition-colors last:border-0 hover:bg-cream/70"
                      >
                        <th scope="row" className="px-6 py-4 text-left font-medium text-ink">
                          {service.name}
                        </th>
                        {sessionLengths.map((length) => (
                          <td key={length.key} className="px-6 py-4 text-right">
                            <PriceValue price={service.prices[length.key]} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-muted">
                Prices are placeholders while rates are finalized. Call{" "}
                <a
                  href={siteConfig.contact.phoneHref}
                  className="font-semibold text-olive underline-offset-4 hover:underline"
                >
                  {siteConfig.contact.phoneDisplay}
                </a>{" "}
                or{" "}
                <a
                  href={siteConfig.contact.emailHref}
                  className="font-semibold break-all text-olive underline-offset-4 hover:underline"
                >
                  email us
                </a>{" "}
                for current pricing.
              </p>
            </div>

            <aside className="min-w-0 space-y-4 self-start lg:sticky lg:top-24">
              <div className="rounded-[1.75rem] bg-olive-deep p-7 text-white">
                <Eyebrow tone="light">Ready when you are</Eyebrow>
                <h3 className="mt-4 font-display text-2xl leading-snug font-semibold text-balance">
                  Book your treatment
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-white/75">
                  Choose your treatment and session length when you book, and we will confirm the
                  rate before your visit.
                </p>
                <div className="mt-6 flex flex-col gap-2.5">
                  <ButtonLink href={bookingHref} variant="light" className="justify-center">
                    Book Appointment
                  </ButtonLink>
                  <a
                    href={siteConfig.contact.phoneHref}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-medium text-white transition-colors hover:border-white/50 hover:bg-white/10"
                  >
                    <Phone className="h-4 w-4" aria-hidden />
                    {siteConfig.contact.phoneDisplay}
                  </a>
                </div>
              </div>

              <div className="rounded-[1.75rem] border border-line bg-white p-6">
                <h3 className="flex items-center gap-2 text-sm font-semibold tracking-[0.14em] text-muted uppercase">
                  <BookOpen className="h-4 w-4 text-olive" aria-hidden />
                  Good to know
                </h3>
                <ul className="mt-4 space-y-3">
                  {goodToKnow.map((item) => (
                    <li key={item} className="flex gap-3 text-[15px] leading-relaxed text-muted">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        </Container>
      </section>
    </>
  );
}
