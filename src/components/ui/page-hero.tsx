import type { ReactNode } from "react";

import { Container } from "@/components/ui/container";
import { Eyebrow } from "@/components/ui/section-title";

type PageHeroProps = {
  eyebrow: string;
  title: string;
  lead?: string;
  children?: ReactNode;
};

export function PageHero({ eyebrow, title, lead, children }: PageHeroProps) {
  return (
    <section className="relative isolate overflow-hidden bg-olive-deep pt-36 pb-16 text-white sm:pt-40 lg:pb-20">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 -right-24 h-[420px] w-[420px] rounded-full bg-gold/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-40 -left-24 h-[380px] w-[380px] rounded-full bg-white/5 blur-3xl"
      />
      <Container className="relative">
        <Eyebrow tone="light">{eyebrow}</Eyebrow>
        <h1 className="mt-5 max-w-3xl font-display text-[clamp(2.25rem,1.6rem+3vw,3.75rem)] leading-[1.05] font-semibold tracking-[-0.02em] text-balance text-white">
          {title}
        </h1>
        {lead ? <p className="prose-lead mt-5 max-w-2xl text-white/75">{lead}</p> : null}
        {children ? <div className="mt-8">{children}</div> : null}
      </Container>
    </section>
  );
}
