import { HeartPulse, Leaf, Sparkles } from "lucide-react";
import Image from "next/image";

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { SectionTitle } from "@/components/ui/section-title";
import { siteConfig } from "@/lib/site-config";

const pillars = [
  {
    icon: HeartPulse,
    title: "Care built around you",
    description:
      "Every session starts with your goals, your comfort, and how your body is feeling that day.",
  },
  {
    icon: Leaf,
    title: "Relax and recover",
    description:
      "A calm clinic with a sauna on site, so treatment and relaxation can happen in one visit.",
  },
  {
    icon: Sparkles,
    title: "A small, familiar practice",
    description:
      "A welcoming, unhurried space in SE Calgary where you are always seen as an individual.",
  },
];

export function Intro() {
  return (
    <section className="section-shell bg-cream">
      <Container>
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className="relative">
            <div className="overflow-hidden rounded-[2.5rem] rounded-tl-[7rem]">
              <Image
                src="/images/why-choose-us-image-elite.jpg"
                alt="A PrimeCare massage therapist caring for a client in a calm treatment room"
                width={1200}
                height={900}
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="absolute -right-2 bottom-6 w-44 rounded-3xl bg-white p-5 shadow-[0_30px_60px_-30px_rgba(16,16,16,0.45)] sm:-right-6 sm:w-52">
              <div className="text-3xl font-semibold text-olive">1 : 1</div>
              <p className="mt-1 text-sm leading-snug text-muted">
                Personal attention in every treatment
              </p>
            </div>

            <div
              aria-hidden
              className="absolute -top-5 -left-5 hidden h-24 w-24 rounded-full border border-olive/20 sm:block"
            />
          </div>

          <div>
            <SectionTitle
              eyebrow="Welcome to PrimeCare"
              title="Massage therapy that treats you as a whole person"
              lead={`${siteConfig.name} is a small clinic in southeast Calgary built on calm, personalized care. Instead of a one-size-fits-all routine, each appointment is shaped around how your body feels and what you want to achieve.`}
            />

            <ul className="mt-10 space-y-7">
              {pillars.map(({ icon: Icon, title, description }) => (
                <li key={title} className="flex gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sage text-olive">
                    <Icon className="h-6 w-6" aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold text-ink">{title}</h3>
                    <p className="mt-1.5 leading-relaxed text-muted">{description}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-10 flex flex-wrap items-center gap-3">
              <ButtonLink href="/about">More about PrimeCare</ButtonLink>
              <ButtonLink href="/services" variant="outline" size="md">
                View services
              </ButtonLink>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
