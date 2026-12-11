import { GraduationCap, HandHeart, Quote, Users } from "lucide-react";

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { SectionTitle } from "@/components/ui/section-title";
import { therapists } from "@/lib/therapists";

const therapistTraits = [
  { icon: GraduationCap, label: "Registered massage therapy training" },
  { icon: HandHeart, label: "Warm, hands-on approach" },
  { icon: Users, label: "Male & female therapists" },
];

type TherapistCardProps = {
  name: string;
  role: string;
  initials: string;
  bio: string;
};

function TherapistCard({ name, role, initials, bio }: TherapistCardProps) {
  return (
    <article className="group flex flex-col rounded-[1.75rem] border border-line bg-white p-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_60px_-35px_rgba(16,16,16,0.45)]">
      <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden rounded-[1.25rem] bg-gradient-to-br from-sage to-sand">
        <span className="font-display text-6xl font-semibold text-olive/30">{initials}</span>
        <span className="absolute top-3 left-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium tracking-wide text-muted backdrop-blur">
          Photo coming soon
        </span>
      </div>
      <div className="flex flex-1 flex-col px-3 pt-5 pb-3">
        <h3 className="font-display text-xl font-semibold text-ink">{name}</h3>
        <p className="text-sm font-medium text-olive">{role}</p>
        <p className="mt-3 flex-1 text-[15px] leading-relaxed text-muted">{bio}</p>
      </div>
    </article>
  );
}

export function TherapistIntro() {
  return (
    <section id="therapists" className="section-shell scroll-mt-24 bg-sand">
      <Container>
        <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
          <div className="lg:sticky lg:top-28">
            <SectionTitle
              eyebrow="Meet your therapists"
              title="Skilled hands, a warm welcome"
              lead="At PrimeCare you work with the same small team each visit. Your therapist takes the time to listen first, then shapes the treatment around what you need."
            />

            <ul className="mt-8 space-y-3">
              {therapistTraits.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-3 text-[15px] text-ink">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-olive shadow-sm">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  {label}
                </li>
              ))}
            </ul>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <ButtonLink href="/about">Read our story</ButtonLink>
              <ButtonLink href="/contact" variant="outline">
                Meet us in person
              </ButtonLink>
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            {therapists.map((therapist) => (
              <TherapistCard
                key={therapist.initials}
                name={therapist.name}
                role={therapist.role}
                initials={therapist.initials}
                bio={therapist.bio}
              />
            ))}
          </div>
        </div>

        <figure className="mt-14 flex flex-col items-start gap-4 rounded-[1.75rem] border border-olive/15 bg-white p-7 sm:flex-row sm:items-center sm:gap-6">
          <Quote className="h-9 w-9 shrink-0 text-olive/40" aria-hidden />
          <blockquote className="font-display text-lg leading-snug text-ink sm:text-xl">
            &ldquo;Every treatment starts with listening. When we understand how you move and how
            you feel, we can make each session genuinely useful.&rdquo;
          </blockquote>
          <figcaption className="text-sm font-medium text-muted sm:ml-auto sm:shrink-0">
            &mdash; The PrimeCare team
          </figcaption>
        </figure>
      </Container>
    </section>
  );
}
