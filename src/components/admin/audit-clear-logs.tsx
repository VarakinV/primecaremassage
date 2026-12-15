"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

import { clearAuditLogsAction } from "@/app/(admin)/admin/audit/actions";
import { inputClass, labelClass } from "@/components/auth/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toaster";

type Mode = "older" | "all";

export function AuditClearLogs() {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("older");
  const [days, setDays] = useState("90");
  const [isPending, startTransition] = useTransition();

  function submit() {
    const formData = new FormData();
    formData.set("mode", mode);
    formData.set("days", days);
    formData.set("confirm", "DELETE");
    startTransition(async () => {
      const result = await clearAuditLogsAction(formData);
      toast(result.status === "success" ? "success" : "error", result.message ?? "Something went wrong.");
      if (result.status === "success") {
        setOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50"
      >
        <Trash2 className="h-4 w-4" aria-hidden />
        Clear logs
      </button>

      <Modal
        open={open}
        onClose={() => (isPending ? undefined : setOpen(false))}
        title="Clear audit logs"
      >
        <p className="text-sm text-muted">
          Remove audit entries from the database. This cannot be undone. The clearing action itself is recorded.
        </p>

        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor="audit-clear-mode" className={labelClass}>What to clear</label>
            <select
              id="audit-clear-mode"
              value={mode}
              onChange={(event) => setMode(event.target.value as Mode)}
              className={inputClass}
            >
              <option value="older">Logs older than…</option>
              <option value="all">All logs</option>
            </select>
          </div>

          {mode === "older" ? (
            <div>
              <label htmlFor="audit-clear-days" className={labelClass}>Retention</label>
              <select
                id="audit-clear-days"
                value={days}
                onChange={(event) => setDays(event.target.value)}
                className={inputClass}
              >
                <option value="30">Older than 30 days</option>
                <option value="90">Older than 90 days</option>
                <option value="180">Older than 180 days</option>
                <option value="365">Older than 365 days</option>
              </select>
            </div>
          ) : (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              All audit logs will be deleted. A single entry recording this action will be kept.
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => setOpen(false)}
            disabled={isPending}
            className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-cream disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={isPending}
            className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
          >
            {isPending ? "Clearing…" : "Delete logs"}
          </button>
        </div>
      </Modal>
    </>
  );
}
