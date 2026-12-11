import { Check, Clock, Heart, Leaf, MapPin, Users } from "lucide-react";
import Image from "next/image";

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Eyebrow } from "@/components/ui/section-title";
import { bookingHref, siteConfig } from "@/lib/site-config";

const highlights = [
  { icon: Heart, label: "Personalized treatments" },
  { icon: Leaf, label: "Sauna on site" },
  { icon: Clock, label: "Flexible appointment times" },
  { icon: Users, label: "Male & female therapists" },
];

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-ink">
      <Image
        src="/images/hero-bg-image-elite.jpg"
        alt="A client relaxing on a massage table during a treatment"
        width={1920}
        height={1280}
        loading="eager"
        fetchPriority="high"
        sizes="100vw"
        className="absolute inset-0 -z-20 h-full w-full object-cover object-[65%_45%]"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/80 to-ink/40"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/80 via-transparent to-ink/30"
      />

      <Container className="relative flex min-h-[100svh] flex-col justify-end pt-32 pb-24 sm:pt-36 lg:justify-center lg:pt-40 lg:pb-32">
        <div className="max-w-3xl">
          <Eyebrow tone="light">Massage therapy &amp; sauna &middot; SE Calgary</Eyebrow>

          <h1 className="mt-6 font-display text-[clamp(2.6rem,1.5rem+4.2vw,4.75rem)] leading-[1.02] font-semibold tracking-[-0.025em] text-balance text-white">
            Personalized massage therapy for how you <span className="text-sage">move and feel.</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80">
            A calm, welcoming clinic in SE Calgary offering therapeutic, deep tissue, cupping, hot
            stone, prenatal, and lymph drainage massage — with a sauna experience to help you fully
            unwind.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <ButtonLink href={bookingHref} variant="light" size="lg">
              Book Appointment
            </ButtonLink>
            <a
              href="#services"
              className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-4 text-base font-medium text-white transition-colors hover:border-white/50 hover:bg-white/10"
            >
              Explore Services
            </a>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-white/75">
            <span className="inline-flex items-center gap-2">
              <Check className="h-4 w-4 text-sage" aria-hidden />
              {siteConfig.address.street}, {siteConfig.address.city}
            </span>
            <span className="hidden h-1 w-1 rounded-full bg-white/40 sm:inline-block" aria-hidden />
            <a
              href={siteConfig.address.mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 transition-colors hover:text-white"
            >
              <MapPin className="h-4 w-4 text-sage" aria-hidden />
              Get directions
            </a>
          </div>
        </div>

        <ul className="mt-14 flex max-w-3xl flex-wrap gap-3 lg:mt-16">
          {highlights.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/5 py-2 pr-4 pl-2 text-sm font-medium text-white/90 backdrop-blur-md"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sage text-olive">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              {label}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
