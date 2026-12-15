"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { ForbiddenError, UnauthenticatedError, requireAdminForAction } from "@/lib/modules/auth/action-guards";
import { countAuditLogs, recordAuditEvent } from "@/lib/modules/audit/audit-log";
import { prisma } from "@/lib/db/prisma";

export type AuditActionResult = {
  status: "idle" | "error" | "success";
  message?: string;
  deleted?: number;
};

const ALLOWED_DAYS = [30, 90, 180, 365] as const;

const clearSchema = z.object({
  mode: z.enum(["older", "all"]),
  days: z.coerce.number().int().optional(),
  confirm: z.literal("DELETE"),
});

export async function clearAuditLogsAction(formData: FormData): Promise<AuditActionResult> {
  try {
    const actor = await requireAdminForAction();
    const parsed = clearSchema.safeParse({
      mode: formData.get("mode"),
      days: formData.get("days") ?? undefined,
      confirm: formData.get("confirm"),
    });
    if (!parsed.success) {
      return { status: "error", message: "Choose what to clear and confirm the action." };
    }

    const { mode, days } = parsed.data;
    let cutoff: Date | null = null;
    if (mode === "older") {
      if (!days || !(ALLOWED_DAYS as readonly number[]).includes(days)) {
        return { status: "error", message: "Choose a valid retention period." };
      }
      cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    }

    const matched = await countAuditLogs(cutoff);
    if (matched === 0) {
      return { status: "success", message: "No matching audit logs to delete.", deleted: 0 };
    }

    const deleted = await prisma.$transaction(async (tx) => {
      const result = await tx.auditLog.deleteMany({
        where: cutoff ? { createdAt: { lt: cutoff } } : {},
      });
      await recordAuditEvent(
        {
          actorUserId: actor.user.id,
          action: "audit.logs.cleared",
          targetType: "AuditLog",
          targetId: actor.user.id,
          metadata: {
            mode,
            days: days ?? null,
            cutoff: cutoff?.toISOString() ?? null,
            deleted: result.count,
          },
        },
        tx,
      );
      return result.count;
    });

    revalidatePath("/admin/audit");
    return {
      status: "success",
      message: `Deleted ${deleted} audit log${deleted === 1 ? "" : "s"}.`,
      deleted,
    };
  } catch (error) {
    if (error instanceof UnauthenticatedError || error instanceof ForbiddenError) {
      return { status: "error", message: error.message };
    }
    console.error("Audit log clear failed", error instanceof Error ? error.name : "unknown error");
    return { status: "error", message: "We couldn't clear the audit logs. Please try again." };
  }
}
