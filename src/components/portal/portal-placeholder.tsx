import { Eyebrow } from "@/components/ui/section-title";

type PortalPageProps = {
  eyebrow: string;
  title: string;
  lead: string;
  cards: { title: string; body: string }[];
  footnote: string;
};

export function PortalPlaceholder({ eyebrow, title, lead, cards, footnote }: PortalPageProps) {
  return (
    <div>
      <Eyebrow tone="sage">{eyebrow}</Eyebrow>
      <h1 className="font-display mt-4 text-3xl font-semibold tracking-tight text-ink">{title}</h1>
      <p className="prose-lead mt-3 max-w-2xl text-muted">{lead}</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {cards.map((card) => (
          <div key={card.title} className="rounded-2xl border border-line bg-white p-6">
            <h2 className="font-semibold text-ink">{card.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{card.body}</p>
          </div>
        ))}
      </div>
      <p className="mt-8 text-sm text-muted">{footnote}</p>
    </div>
  );
}
