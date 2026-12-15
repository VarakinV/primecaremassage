"use client";

import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Mail, Plus } from "lucide-react";

import {
  createClientAction,
  inviteClientAction,
  toggleClientActiveAction,
  updateClientAction,
} from "@/app/(admin)/admin/client/actions";
import { ActionForm, EditButton, TextField, ToggleAction } from "@/components/admin/admin-forms";
import { inputClass } from "@/components/auth/field";
import { Avatar } from "@/components/ui/avatar";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toaster";
import { Modal } from "@/components/ui/modal";

const PAGE_SIZE = 10;

export type ClientRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  hasAccount: boolean;
  emailVerified: boolean;
  hasActiveInvitation: boolean;
  avatarUrl: string | null;
};

export function ClientsManager({ clients }: { clients: ClientRow[] }) {
  const [editing, setEditing] = useState<ClientRow | "new" | null>(null);
  const isNew = editing === "new";
  const editingRow = typeof editing === "object" ? editing : null;

  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    if (!needle) return clients;
    return clients.filter((client) =>
      [client.firstName, client.lastName, `${client.firstName} ${client.lastName}`, client.email, client.phone ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [clients, deferredQuery]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Clients</h1>
          <p className="mt-1 text-sm text-muted">Manage client contact profiles and account invitations.</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="inline-flex items-center gap-2 rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New client
        </button>
      </div>

      <div className="mt-5 w-full sm:max-w-sm">
        <label htmlFor="client-search" className="sr-only">Search clients by name, email or phone</label>
        <input
          id="client-search"
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(1);
          }}
          placeholder="Search name, email, or phone"
          className={inputClass}
        />
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-sage/60 text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Client</th>
              <th scope="col" className="px-4 py-3">Phone</th>
              <th scope="col" className="px-4 py-3">Account</th>
              <th scope="col" className="px-4 py-3">Active</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-muted">
                  {clients.length === 0 ? "No clients yet." : "No clients match your search."}
                </td>
              </tr>
            ) : null}
            {pageRows.map((client) => (
              <tr key={client.id}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar url={client.avatarUrl} name={`${client.firstName} ${client.lastName}`} size={36} />
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{client.firstName} {client.lastName}</p>
                      <p className="truncate text-xs text-muted">{client.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">{client.phone || "—"}</td>
                <td className="px-4 py-3">
                  {client.hasAccount ? (
                    <span>{client.emailVerified ? "Active" : "Email unverified"}</span>
                  ) : client.hasActiveInvitation ? (
                    <span>Invitation pending</span>
                  ) : (
                    <span className="text-muted">No account</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <ToggleAction
                    label={client.isActive ? `Deactivate ${client.firstName} ${client.lastName}` : `Activate ${client.firstName} ${client.lastName}`}
                    checked={client.isActive}
                    action={toggleClientActiveAction}
                    hidden={{ id: client.id }}
                  />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    {!client.hasAccount && client.isActive ? (
                      <InviteButton id={client.id} email={client.email} resend={client.hasActiveInvitation} />
                    ) : null}
                    <EditButton
                      label={`Edit ${client.firstName} ${client.lastName}`}
                      onEdit={() => setEditing(client)}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <Pagination page={currentPage} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={isNew ? "New client" : `Edit ${editingRow?.firstName ?? "client"} ${editingRow?.lastName ?? ""}`}
      >
        {isNew ? (
          <ActionForm
            action={createClientAction}
            submitLabel="Create client"
            onCancel={() => setEditing(null)}
            onSuccess={() => setEditing(null)}
          >
            {(fieldErrors) => (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="firstName" label="First name" required autoComplete="given-name" error={fieldErrors.firstName} />
                  <TextField name="lastName" label="Last name" required autoComplete="family-name" error={fieldErrors.lastName} />
                </div>
                <TextField name="email" label="Email" type="email" required autoComplete="email" error={fieldErrors.email} />
                <TextField name="phone" label="Phone (optional)" type="tel" autoComplete="tel" error={fieldErrors.phone} />
                <p className="text-sm text-muted">
                  Admin-created clients do not need to verify their email. You can send them an account invitation after creating the profile.
                </p>
              </>
            )}
          </ActionForm>
        ) : null}

        {editingRow ? (
          <ActionForm
            action={updateClientAction}
            submitLabel="Save changes"
            onCancel={() => setEditing(null)}
            onSuccess={() => setEditing(null)}
          >
            {(fieldErrors) => (
              <>
                <input type="hidden" name="id" value={editingRow.id} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField name="firstName" label="First name" required defaultValue={editingRow.firstName} error={fieldErrors.firstName} />
                  <TextField name="lastName" label="Last name" required defaultValue={editingRow.lastName} error={fieldErrors.lastName} />
                </div>
                <div>
                  <p className="text-sm font-medium text-ink">Email</p>
                  <p className="mt-1 text-sm text-muted">{editingRow.email}</p>
                  <p className="mt-1 text-xs text-muted">Email address cannot be changed here.</p>
                </div>
                <TextField name="phone" label="Phone (optional)" type="tel" defaultValue={editingRow.phone ?? ""} error={fieldErrors.phone} />
              </>
            )}
          </ActionForm>
        ) : null}
      </Modal>
    </div>
  );
}

function InviteButton({ id, email, resend }: { id: string; email: string; resend: boolean }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const toast = useToast();

  return (
    <button
      type="button"
      disabled={isPending}
      aria-label={`${resend ? "Resend" : "Send"} account invitation to ${email}`}
      title={resend ? "Resend invitation" : "Send invitation"}
      onClick={() => {
        const formData = new FormData();
        formData.set("id", id);
        startTransition(async () => {
          const result = await inviteClientAction(formData);
          toast(result.status === "success" ? "success" : "error", result.message ?? "Something went wrong.");
          if (result.status === "success") router.refresh();
        });
      }}
      className="rounded-lg p-2 text-muted transition-colors hover:bg-sage hover:text-olive disabled:opacity-60"
    >
      <Mail className="h-4 w-4" aria-hidden />
    </button>
  );
}
