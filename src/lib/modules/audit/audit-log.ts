import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

type Db = Prisma.TransactionClient;

export type AuditEvent = {
  actorUserId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Prisma.InputJsonObject;
};

export async function recordAuditEvent(event: AuditEvent, db: Db = prisma) {
  await db.auditLog.create({
    data: {
      actorUserId: event.actorUserId,
      action: event.action,
      targetType: event.targetType,
      targetId: event.targetId,
      metadata: event.metadata,
    },
  });
}

export async function countAuditLogs(cutoff: Date | null) {
  return prisma.auditLog.count({ where: cutoff ? { createdAt: { lt: cutoff } } : {} });
}

export async function deleteAuditLogs(cutoff: Date | null) {
  return prisma.auditLog.deleteMany({ where: cutoff ? { createdAt: { lt: cutoff } } : {} });
}
