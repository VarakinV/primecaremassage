import Link from "next/link";
import { Suspense } from "react";

import { prisma } from "@/lib/db/prisma";
import { AuditClearLogs } from "@/components/admin/audit-clear-logs";
import { requireRole } from "@/lib/modules/auth/guards";
import { formatInstantInTimeZone } from "@/lib/modules/booking/clinic-time";

export const metadata = {
  title: "Audit log",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 50;

export default function AdminAuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Audit log</h1>
          <p className="mt-1 text-sm text-muted">
            Recent changes to services, categories, therapists, and clinic records. Newest first.
          </p>
        </div>
        <AuditClearLogs />
      </div>

      <Suspense fallback={<p className="mt-6 text-sm text-muted">Loading audit log…</p>}>
        <AuditRows searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AuditRows({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole(["ADMIN"], "/admin/audit");
  const params = await searchParams;
  const pageParam = Array.isArray(params.page) ? params.page[0] : params.page;
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);

  const [entries, total] = await Promise.all([
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { actor: { select: { email: true, firstName: true, lastName: true } } },
    }),
    prisma.auditLog.count(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <div className="mt-6 relative overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-sage/60 text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">When</th>
              <th scope="col" className="px-4 py-3">Actor</th>
              <th scope="col" className="px-4 py-3">Action</th>
              <th scope="col" className="px-4 py-3">Target</th>
              <th scope="col" className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-muted">
                  No audit entries yet.
                </td>
              </tr>
            ) : null}
            {entries.map((entry) => (
              <tr key={entry.id} className="align-top">
                <td className="whitespace-nowrap px-4 py-3 text-muted">
                  {formatInstantInTimeZone(entry.createdAt, "America/Edmonton")}
                </td>
                <td className="px-4 py-3">
                  {entry.actor
                    ? `${entry.actor.firstName ?? ""} ${entry.actor.lastName ?? ""}`.trim() || entry.actor.email
                    : "System"}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-ink">{entry.action}</td>
                <td className="px-4 py-3 text-muted">
                  {entry.targetType} <span className="font-mono text-xs">{entry.targetId.slice(0, 8)}</span>
                </td>
                <td className="px-4 py-3 text-xs text-muted">
                  {entry.metadata ? JSON.stringify(entry.metadata) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav aria-label="Audit log pages" className="mt-4 flex items-center justify-between text-sm">
        {page > 1 ? (
          <Link href={`/admin/audit?page=${page - 1}`} className="text-olive underline-offset-4 hover:underline">
            Newer
          </Link>
        ) : (
          <span />
        )}
        <span className="text-muted">
          Page {page} of {totalPages}
        </span>
        {page < totalPages ? (
          <Link href={`/admin/audit?page=${page + 1}`} className="text-olive underline-offset-4 hover:underline">
            Older
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </>
  );
}
