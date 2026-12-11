import type { Metadata } from "next";
import {
  BadgeCheck,
  BookOpen,
  GraduationCap,
  HandHeart,
  HeartHandshake,
  Leaf,
  ListChecks,
  Quote,
  Sparkles,
} from "lucide-react";
import Image from "next/image";

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { Eyebrow, SectionTitle } from "@/components/ui/section-title";
import { bookingHref, siteConfig } from "@/lib/site-config";
import { services } from "@/lib/services";
import { leadTherapist } from "@/lib/therapists";

export const metadata: Metadata = {
  title: "About",
  description: `Meet the therapist behind ${siteConfig.name} in southeast Calgary and learn about the clinic's treatment philosophy, professional background, and space.`,
  alternates: { canonical: "/about" },
};

const qualificationRows = [
  {
    icon: BadgeCheck,
    label: "Professional registration",
    value: "Registration body and registration number will be added here.",
  },
  {
    icon: GraduationCap,
    label: "Education & training",
    value: "Massage therapy education, certifications, and training details will be added here.",
  },
  {
    icon: BookOpen,
    label: "Continuing education",
    value: "Recent courses and professional development will be added here.",
  },
];

const philosophy = [
  {
    icon: HandHeart,
    title: "Listen before treating",
    description:
      "Every appointment starts with a conversation about what you are feeling, what you want to change, and what your body has been through.",
  },
  {
    icon: HeartHandshake,
    title: "Treat the whole person",
    description:
      "A tight shoulder is rarely just a shoulder. Treatment considers how you move, work, rest, and recover — not only the spot that hurts.",
  },
  {
    icon: Leaf,
    title: "Make care practical",
    description:
      "Sessions are shaped to fit real life, with pressure and techniques you are comfortable with and guidance you can use between visits.",
  },
];

type GalleryPhoto = {
  src: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
  aspect: string;
  span?: string;
};

const gallery: GalleryPhoto[] = [
  {
    src: "/images/sauna.webp",
    alt: "Wooden sauna interior with a bucket, ladle, and steam",
    caption: "The sauna",
    width: 1280,
    height: 853,
    span: "sm:col-span-3",
    aspect: "aspect-[16/10] sm:aspect-[2/1]",
  },
  {
    src: "/images/service-image-1-elite.jpg",
    alt: "Two massage therapists working with clients in a calm treatment room",
    caption: "Massage therapy",
    width: 1200,
    height: 800,
    aspect: "aspect-[4/3]",
  },
  {
    src: "/images/service-image-3-elite.jpg",
    alt: "A therapist providing a gentle massage in warm, soft light",
    caption: "Treatment room",
    width: 1200,
    height: 800,
    aspect: "aspect-[4/3]",
  },
  {
    src: "/images/why-choose-us-image-elite.jpg",
    alt: "A massage therapist caring for a client during a treatment",
    caption: "Personal care",
    width: 610,
    height: 690,
    aspect: "aspect-[4/3]",
  },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About PrimeCare"
        title="A small clinic with a personal approach"
        lead="PrimeCare Massage Therapy is built around unhurried, one-to-one care. Here is a closer look at your therapist, the training behind the practice, and the space we work in."
      />

      <section className="section-shell bg-cream">
        <Container>
          <div className="grid items-start gap-12 lg:grid-cols-[0.85fr_1fr] lg:gap-16">
            <div className="relative">
              <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-sage to-sand">
                <span className="font-display text-8xl font-semibold text-olive/25">
                  {leadTherapist.initials}
                </span>
                <span className="absolute top-5 left-5 rounded-full bg-white/90 px-3 py-1 text-xs font-medium tracking-wide text-muted backdrop-blur">
                  Photo coming soon
                </span>
              </div>
              <div
                aria-hidden
                className="absolute -right-4 -bottom-4 hidden h-28 w-28 rounded-full border border-olive/20 sm:block"
              />
            </div>

            <div>
              <Eyebrow className="mb-5">Meet your therapist</Eyebrow>
              <h2 className="section-title text-ink">{leadTherapist.name}</h2>
              <p className="mt-2 text-lg font-medium text-olive">{leadTherapist.role}</p>

              <span className="mt-5 inline-flex items-center gap-2 rounded-full border border-olive/15 bg-white px-3.5 py-1.5 text-xs font-medium tracking-wide text-muted">
                <Sparkles className="h-3.5 w-3.5 text-gold" aria-hidden />
                Biography coming soon
              </span>

              <div className="mt-6 space-y-4 leading-relaxed text-muted">
                <p>
                  This is where your therapist&apos;s introduction belongs — the story of how they
                  came to massage therapy, what drew them to open PrimeCare, and what they want
                  every client to feel when they walk out the door.
                </p>
                <p>
                  Add a few sentences about the clients they most enjoy working with, the treatments
                  they are known for, and what a first visit is like. Real details here build trust
                  faster than any marketing line.
                </p>
                <p>
                  PrimeCare is a small team with both a male and a female therapist, so clients can
                  choose the therapist who helps them feel most at ease. The second therapist&apos;s
                  profile can be added here as the practice grows.
                </p>
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <ButtonLink href={bookingHref}>Book Appointment</ButtonLink>
                <ButtonLink href="/services" variant="outline">
                  View services
                </ButtonLink>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="section-shell bg-sand">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
            <SectionTitle
              eyebrow="Qualifications & background"
              title="Training you can trust"
              lead="Professional registration, education, and continuing education details will be listed here. In the meantime, here is what you can expect from any treatment at PrimeCare."
            />

            <div className="space-y-3">
              {qualificationRows.map(({ icon: Icon, label, value }) => (
                <div
                  key={label}
                  className="flex items-start gap-4 rounded-2xl border border-line bg-white p-5"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage text-olive">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
                      {label}
                    </p>
                    <p className="mt-1 text-[15px] leading-relaxed text-ink">{value}</p>
                  </div>
                </div>
              ))}

              <div className="rounded-2xl border border-olive/15 bg-white p-5">
                <div className="flex items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage text-olive">
                    <ListChecks className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
                      Areas of focus
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {services.map((service) => (
                        <li
                          key={service.slug}
                          className="rounded-full bg-sage px-3 py-1 text-sm font-medium text-olive"
                        >
                          {service.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="section-shell bg-cream">
        <Container>
          <SectionTitle
            eyebrow="Treatment philosophy"
            title="How we approach every session"
            lead="Techniques matter, but so does the way care is delivered. These three ideas shape every appointment at PrimeCare."
            align="center"
          />

          <ul className="mt-12 grid gap-5 md:grid-cols-3 lg:mt-16">
            {philosophy.map(({ icon: Icon, title, description }, index) => (
              <li
                key={title}
                className="relative rounded-3xl border border-line bg-white p-7 transition-all duration-300 hover:-translate-y-1 hover:border-olive/20 hover:shadow-[0_28px_50px_-35px_rgba(16,16,16,0.4)]"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage text-olive">
                    <Icon className="h-6 w-6" aria-hidden />
                  </span>
                  <span className="font-display text-2xl font-semibold text-olive/20">
                    0{index + 1}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-ink">{title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{description}</p>
              </li>
            ))}
          </ul>

          <figure className="mt-12 flex flex-col items-start gap-4 rounded-[1.75rem] border border-olive/15 bg-sage/60 p-7 sm:flex-row sm:items-center sm:gap-6">
            <Quote className="h-9 w-9 shrink-0 text-olive/40" aria-hidden />
            <blockquote className="font-display text-lg leading-snug text-ink sm:text-xl">
              &ldquo;The best treatment is the one that fits your body and your life — not a routine
              repeated from the last client.&rdquo;
            </blockquote>
            <figcaption className="text-sm font-medium text-muted sm:ml-auto sm:shrink-0">
              &mdash; The PrimeCare team
            </figcaption>
          </figure>
        </Container>
      </section>

      <section className="section-shell bg-sage">
        <Container>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <SectionTitle
              eyebrow="Inside the clinic"
              title="A calm space to slow down"
              lead="A quiet treatment room and an on-site sauna are at the heart of the PrimeCare experience."
            />
            <p className="max-w-sm text-sm leading-relaxed text-muted lg:pb-2">
              The images below are illustrative for now. Real photographs of the PrimeCare clinic
              will be added soon.
            </p>
          </div>

          <ul className="mt-10 grid gap-4 sm:grid-cols-3">
            {gallery.map((photo) => (
              <li
                key={photo.src}
                className={`group relative overflow-hidden rounded-[1.5rem] bg-olive-deep ${photo.span ?? ""} ${photo.aspect}`}
              >
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  width={photo.width}
                  height={photo.height}
                  sizes={photo.span ? "100vw" : "(max-width: 640px) 100vw, 33vw"}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div
                  aria-hidden
                  className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent"
                />
                <span className="absolute top-4 left-4 rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium tracking-wide text-muted backdrop-blur">
                  Illustrative
                </span>
                <span className="absolute bottom-4 left-5 text-sm font-semibold text-white">
                  {photo.caption}
                </span>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="bg-cream pt-20 pb-20 lg:pt-28 lg:pb-28">
        <Container>
          <div className="flex flex-col items-start gap-6 rounded-[2rem] bg-olive-deep p-8 text-white sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-semibold tracking-[0.14em] text-white/60 uppercase">
                Come say hello
              </p>
              <p className="mt-2 font-display text-2xl leading-snug font-semibold text-balance sm:text-3xl">
                Ready to book your first appointment?
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <ButtonLink href={bookingHref} variant="light" size="lg">
                Book Appointment
              </ButtonLink>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
