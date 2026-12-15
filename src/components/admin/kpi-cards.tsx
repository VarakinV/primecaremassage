import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import type { AdminKpiData } from "@/lib/modules/booking/kpis";

const whole = new Intl.NumberFormat("en-CA", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("en-CA", { maximumFractionDigits: 1 });
const cadWhole = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  maximumFractionDigits: 0,
});
const cadCents = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

type Change = { direction: "up" | "down" | "flat"; text: string; good: boolean | null };

function percentChange(current: number, previous: number): Change | null {
  if (previous === 0) {
    if (current === 0) return { direction: "flat", text: "No change vs previous month", good: null };
    return { direction: "up", text: "New vs previous month", good: true };
  }
  const change = ((current - previous) / previous) * 100;
  return {
    direction: change > 0 ? "up" : change < 0 ? "down" : "flat",
    text: `${oneDecimal.format(Math.abs(change))}% vs previous month`,
    good: change > 0 ? true : change < 0 ? false : null,
  };
}

function pointsChange(current: number, previous: number, previousTotal: number): Change | null {
  if (previousTotal === 0) return null;
  const change = current - previous;
  return {
    direction: change > 0 ? "up" : change < 0 ? "down" : "flat",
    text: `${oneDecimal.format(Math.abs(change))} pts vs previous month`,
    good: change < 0 ? true : change > 0 ? false : null,
  };
}

function ChangeLine({ change }: { change: Change | null }) {
  if (!change) return <p className="mt-2 text-xs text-muted">No prior data</p>;
  const Icon = change.direction === "up" ? ArrowUpRight : change.direction === "down" ? ArrowDownRight : Minus;
  const tone = change.good === true ? "text-green-700" : change.good === false ? "text-red-700" : "text-muted";
  return (
    <p className={`mt-2 inline-flex items-center gap-1 text-xs font-medium ${tone}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {change.text}
    </p>
  );
}

export function AdminKpiCards({ data }: { data: AdminKpiData }) {
  const { current, previous } = data;

  const cards: Array<{ label: string; value: string; detail?: string; change: Change | null }> = [
    {
      label: "Total bookings",
      value: whole.format(current.total),
      change: percentChange(current.total, previous.total),
    },
    {
      label: "Completed appointments",
      value: whole.format(current.completed),
      detail: `${oneDecimal.format(current.completedRate)}% of bookings`,
      change: percentChange(current.completed, previous.completed),
    },
    {
      label: "Total revenue",
      value: cadWhole.format(current.revenue),
      change: percentChange(current.revenue, previous.revenue),
    },
    {
      label: "Average revenue per appointment",
      value: cadCents.format(current.averageRevenue),
      detail: "per completed appointment",
      change: percentChange(current.averageRevenue, previous.averageRevenue),
    },
    {
      label: "New clients",
      value: whole.format(current.newClients),
      detail: "clients with a completed visit",
      change: percentChange(current.newClients, previous.newClients),
    },
    {
      label: "Returning clients",
      value: whole.format(current.returningClients),
      detail: "clients with a completed visit",
      change: percentChange(current.returningClients, previous.returningClients),
    },
    {
      label: "Cancellation rate",
      value: `${oneDecimal.format(current.cancellationRate)}%`,
      detail: `${whole.format(current.cancelled)} of ${whole.format(current.total)} bookings`,
      change: pointsChange(current.cancellationRate, previous.cancellationRate, previous.total),
    },
    {
      label: "No-show rate",
      value: `${oneDecimal.format(current.noShowRate)}%`,
      detail: `${whole.format(current.noShow)} of ${whole.format(current.total)} bookings`,
      change: pointsChange(current.noShowRate, previous.noShowRate, previous.total),
    },
  ];

  return (
    <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-ink">This month</h2>
        <p className="mt-0.5 text-xs text-muted">
          {data.currentMonthLabel} compared with {data.previousMonthLabel}
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-xl border border-line bg-cream/40 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold text-ink">{card.value}</p>
            {card.detail ? <p className="mt-0.5 text-xs text-muted">{card.detail}</p> : null}
            <ChangeLine change={card.change} />
          </div>
        ))}
      </div>

      <p className="mt-3 text-xs text-muted">
        New and returning clients are based on completed appointments. Comparisons use the full previous month.
      </p>
    </section>
  );
}
