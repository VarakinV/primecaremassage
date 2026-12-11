import { CalendarCheck, HeartHandshake, Leaf, SlidersHorizontal, Sparkles, Users } from "lucide-react";

import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { SectionTitle } from "@/components/ui/section-title";

const reasons = [
  {
    icon: SlidersHorizontal,
    title: "Tailored to you",
    description:
      "Pressure, techniques, and focus areas are adapted to your comfort and goals every visit.",
  },
  {
    icon: Leaf,
    title: "Sauna on site",
    description: "Add warmth and relaxation before or after treatment, all in one place.",
  },
  {
    icon: Users,
    title: "Male & female therapists",
    description: "Choose the therapist who helps you feel most at ease.",
  },
  {
    icon: CalendarCheck,
    title: "Easy, flexible booking",
    description: "Reach us by phone or email to find a time that works for you.",
  },
  {
    icon: HeartHandshake,
    title: "A calm, welcoming space",
    description: "A quiet, unhurried clinic where you are treated like a whole person.",
  },
  {
    icon: Sparkles,
    title: "Small practice, real attention",
    description: "As a small clinic, you get consistency and personal care from your therapist.",
  },
];

export function WhyChoose() {
  return (
    <section className="section-shell bg-cream">
      <Container>
        <SectionTitle
          eyebrow="Why PrimeCare"
          title="Thoughtful care, without the rush"
          lead="Good massage therapy comes down to trust, skill, and a setting where you can truly relax. Here is what you can expect at PrimeCare."
          align="center"
        />

        <ul className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:mt-16 lg:grid-cols-3">
          {reasons.map(({ icon: Icon, title, description }) => (
            <li
              key={title}
              className="group rounded-3xl border border-line bg-white p-7 transition-all duration-300 hover:-translate-y-1 hover:border-olive/20 hover:shadow-[0_28px_50px_-35px_rgba(16,16,16,0.4)]"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sage text-olive transition-colors group-hover:bg-olive group-hover:text-white">
                <Icon className="h-6 w-6" aria-hidden />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-ink">{title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{description}</p>
            </li>
          ))}
        </ul>

        <div className="mt-12 flex justify-center">
          <ButtonLink href="/contact">Book your first visit</ButtonLink>
        </div>
      </Container>
    </section>
  );
}
