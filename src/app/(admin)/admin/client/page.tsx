import { Suspense } from "react";

import { ClientsManager } from "@/components/admin/clients-manager";
import { requireRole } from "@/lib/modules/auth/guards";
import { listClients } from "@/lib/modules/clients/clients";

export const metadata = {
  title: "Clients",
  robots: { index: false, follow: false },
};

export default function AdminClientsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading clients…</p>}>
      <ClientsData />
    </Suspense>
  );
}

async function ClientsData() {
  await requireRole(["ADMIN"], "/admin/client");
  const clients = await listClients();

  return (
    <ClientsManager
      clients={clients.map((client) => ({
        id: client.id,
        firstName: client.firstName,
        lastName: client.lastName,
        email: client.email,
        phone: client.phone,
        isActive: client.isActive,
        hasAccount: Boolean(client.userId),
        emailVerified: client.user?.emailVerified ?? false,
        hasActiveInvitation: client.hasActiveInvitation,
        avatarUrl:
          client.user && client.user.avatarUpdatedAt
            ? `/api/avatar/${client.user.id}?v=${client.user.avatarUpdatedAt.getTime()}`
            : null,
      }))}
    />
  );
}
