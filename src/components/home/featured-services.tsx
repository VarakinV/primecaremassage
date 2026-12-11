import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { SectionTitle } from "@/components/ui/section-title";
import { featuredServices } from "@/lib/services";

export function FeaturedServices() {
  return (
    <section id="services" className="section-shell scroll-mt-24 bg-sage">
      <Container>
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <SectionTitle
            eyebrow="Our massage services"
            title="Treatments tailored to your body and your goals"
            lead="Whether you need relief from tension, help with recovery, or simply time to switch off, there is a treatment for you."
          />
          <ButtonLink href="/services" variant="outline" className="self-start lg:mb-1 lg:self-auto">
            All services
          </ButtonLink>
        </div>

        <ul className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:mt-16 lg:grid-cols-3">
          {featuredServices.map((service) => {
            const Icon = service.icon;

            return (
              <li key={service.slug} className="h-full">
                <Link
                  href="/services"
                  className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-olive/10 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-olive/25 hover:shadow-[0_30px_60px_-35px_rgba(88,94,72,0.6)]"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <Image
                      src={service.image}
                      alt={service.imageIsPlaceholder ? "" : service.imageAlt}
                      aria-hidden={service.imageIsPlaceholder || undefined}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    {service.imageIsPlaceholder ? (
                      <span className="absolute top-4 left-4 rounded-full bg-white/90 px-3 py-1 text-xs font-medium tracking-wide text-muted backdrop-blur">
                        Photo coming soon
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col px-6 pb-6">
                    <span className="relative z-10 -mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-olive text-white shadow-lg shadow-olive/30 transition-colors group-hover:bg-olive-deep">
                      <Icon className="h-6 w-6" aria-hidden />
                    </span>

                    <div className="mt-4 flex items-start justify-between gap-3">
                      <h3 className="font-display text-xl font-semibold text-ink">{service.name}</h3>
                      <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-ink transition-colors group-hover:border-olive group-hover:bg-olive group-hover:text-white">
                        <ArrowUpRight className="h-4 w-4" aria-hidden />
                      </span>
                    </div>
                    <p className="mt-3 flex-1 leading-relaxed text-muted">{service.summary}</p>
                    <span className="mt-5 text-sm font-semibold text-olive">Learn more</span>
                  </div>
                </Link>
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
  );
}
