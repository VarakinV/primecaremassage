import { CalendarCheck, Flame, Leaf, Thermometer } from "lucide-react";
import Image from "next/image";

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Eyebrow } from "@/components/ui/section-title";
import { bookingHref, siteConfig } from "@/lib/site-config";

const features = [
  {
    icon: Flame,
    title: "Warm up and unwind",
    description: "Gentle, even heat helps your body relax before or after your massage.",
  },
  {
    icon: Leaf,
    title: "A quiet, private space",
    description: "A rustic wood sauna inside the clinic, away from the noise of the city.",
  },
  {
    icon: Thermometer,
    title: "Add it to your visit",
    description: "Pair the sauna with any treatment for a fuller relaxation session.",
  },
];

export function SaunaFeature() {
  return (
    <section className="relative isolate overflow-hidden bg-olive-deep text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 right-0 h-[480px] w-[480px] rounded-full bg-gold/15 blur-3xl"
      />

      <Container className="section-shell relative">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="relative order-2 lg:order-1">
            <div className="overflow-hidden rounded-[2.5rem] rounded-br-[7rem]">
              <Image
                src="/images/sauna.webp"
                alt="Wooden sauna interior with a bucket, ladle, and steam at PrimeCare Massage Therapy"
                width={1280}
                height={853}
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="absolute -top-5 -left-5 hidden h-28 w-28 rounded-full border border-white/25 sm:block" />
          </div>

          <div className="order-1 lg:order-2">
            <Eyebrow tone="light">Signature feature: the sauna</Eyebrow>
            <h2 className="section-title mt-5 text-white">
              Unwind in the sauna — right here at the clinic
            </h2>
            <p className="prose-lead mt-5 text-white/75">
              Our on-site sauna is a highlight of a visit to {siteConfig.shortName}. Warm up, slow
              down, and let the heat help you relax before or after your massage. It is a simple way
              to turn a treatment into a proper reset.
            </p>

            <ul className="mt-9 grid gap-4 sm:grid-cols-1">
              {features.map(({ icon: Icon, title, description }) => (
                <li
                  key={title}
                  className="flex items-start gap-4 rounded-2xl border border-white/10 bg-white/5 p-4"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sage">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-semibold text-white">{title}</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-white/70">{description}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-9">
              <ButtonLink href={bookingHref} variant="light" size="lg">
                <CalendarCheck className="mr-1 h-5 w-5 text-olive" aria-hidden />
                Book a sauna visit
              </ButtonLink>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
