import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { recordAuditEvent } from "@/lib/modules/audit/audit-log";

import {
  serviceRecordFromInput,
  type CategoryInput,
  type ServiceInput,
} from "./catalog";

export class CatalogConflictError extends Error {}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

async function syncServiceDurations(
  tx: Prisma.TransactionClient,
  serviceId: string,
  durations: ServiceInput["durations"],
) {
  const existing = await tx.serviceDuration.findMany({
    where: { serviceId },
    select: { id: true, durationMinutes: true },
  });
  const byMinutes = new Map(existing.map((row) => [row.durationMinutes, row]));
  const kept = new Set<number>();

  for (const [index, duration] of durations.entries()) {
    kept.add(duration.durationMinutes);
    const current = byMinutes.get(duration.durationMinutes);
    if (current) {
      await tx.serviceDuration.update({
        where: { id: current.id },
        data: { priceCad: duration.priceCad, isActive: duration.isActive, sortOrder: index },
      });
    } else {
      await tx.serviceDuration.create({
        data: {
          serviceId,
          durationMinutes: duration.durationMinutes,
          priceCad: duration.priceCad,
          isActive: duration.isActive,
          sortOrder: index,
        },
      });
    }
  }

  for (const row of existing) {
    if (kept.has(row.durationMinutes)) continue;
    const referenced = await tx.booking.count({ where: { serviceDurationId: row.id } });
    if (referenced > 0) {
      await tx.serviceDuration.update({ where: { id: row.id }, data: { isActive: false } });
    } else {
      await tx.serviceDuration.delete({ where: { id: row.id } });
    }
  }
}

export async function createCategory(actorUserId: string, input: CategoryInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      const category = await tx.serviceCategory.create({ data: input });
      await recordAuditEvent(
        {
          actorUserId,
          action: "catalog.category.created",
          targetType: "ServiceCategory",
          targetId: category.id,
          metadata: { name: category.name, slug: category.slug },
        },
        tx,
      );
      return category;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new CatalogConflictError("That slug is already used by another category.");
    throw error;
  }
}

export async function updateCategory(actorUserId: string, id: string, input: CategoryInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      const category = await tx.serviceCategory.update({ where: { id }, data: input });
      await recordAuditEvent(
        {
          actorUserId,
          action: "catalog.category.updated",
          targetType: "ServiceCategory",
          targetId: id,
          metadata: { name: category.name, slug: category.slug, isActive: category.isActive },
        },
        tx,
      );
      return category;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new CatalogConflictError("That slug is already used by another category.");
    throw error;
  }
}

export async function createService(actorUserId: string, input: ServiceInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      const max = await tx.service.aggregate({ _max: { sortOrder: true } });
      const service = await tx.service.create({
        data: { ...serviceRecordFromInput(input), sortOrder: (max._max.sortOrder ?? -1) + 1 },
      });
      await syncServiceDurations(tx, service.id, input.durations);
      if (input.staffIds.length > 0) {
        await tx.staffService.createMany({
          data: input.staffIds.map((staffId) => ({ staffId, serviceId: service.id })),
        });
      }
      await recordAuditEvent(
        {
          actorUserId,
          action: "catalog.service.created",
          targetType: "Service",
          targetId: service.id,
          metadata: {
            name: service.name,
            slug: service.slug,
            durationMinutes: service.durationMinutes,
            therapists: input.staffIds.length,
          },
        },
        tx,
      );
      return service;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new CatalogConflictError("That slug is already used by another service.");
    throw error;
  }
}

export async function updateService(actorUserId: string, id: string, input: ServiceInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      const before = await tx.service.findUniqueOrThrow({ where: { id } });
      const service = await tx.service.update({ where: { id }, data: serviceRecordFromInput(input) });
      await syncServiceDurations(tx, id, input.durations);
      const changed = Object.entries(serviceRecordFromInput(input))
        .filter(([key, value]) => String(before[key as keyof typeof before] ?? "") !== String(value ?? ""))
        .map(([key]) => key);

      const current = await tx.staffService.findMany({ where: { serviceId: id }, select: { staffId: true } });
      const currentIds = new Set(current.map((row) => row.staffId));
      const nextIds = new Set(input.staffIds);
      const toAdd = [...nextIds].filter((staffId) => !currentIds.has(staffId));
      const toRemove = [...currentIds].filter((staffId) => !nextIds.has(staffId));

      if (toRemove.length > 0) {
        await tx.staffService.deleteMany({ where: { serviceId: id, staffId: { in: toRemove } } });
      }
      if (toAdd.length > 0) {
        await tx.staffService.createMany({ data: toAdd.map((staffId) => ({ staffId, serviceId: id })) });
      }

      await recordAuditEvent(
        {
          actorUserId,
          action: "catalog.service.updated",
          targetType: "Service",
          targetId: id,
          metadata: { changedFields: changed, therapistsAdded: toAdd.length, therapistsRemoved: toRemove.length },
        },
        tx,
      );
      return service;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new CatalogConflictError("That slug is already used by another service.");
    throw error;
  }
}

export async function setCategoryActive(actorUserId: string, id: string, isActive: boolean) {
  return prisma.$transaction(async (tx) => {
    const category = await tx.serviceCategory.update({ where: { id }, data: { isActive } });
    await recordAuditEvent(
      {
        actorUserId,
        action: isActive ? "catalog.category.activated" : "catalog.category.deactivated",
        targetType: "ServiceCategory",
        targetId: id,
        metadata: { name: category.name },
      },
      tx,
    );
    return category;
  });
}

export async function setServiceActive(actorUserId: string, id: string, isActive: boolean) {
  return prisma.$transaction(async (tx) => {
    const service = await tx.service.update({ where: { id }, data: { isActive } });
    await recordAuditEvent(
      {
        actorUserId,
        action: isActive ? "catalog.service.activated" : "catalog.service.deactivated",
        targetType: "Service",
        targetId: id,
      },
      tx,
    );
    return service;
  });
}

export async function deleteServiceIfUnused(actorUserId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    const service = await tx.service.findUniqueOrThrow({ where: { id }, select: { id: true, name: true } });
    const bookingCount = await tx.booking.count({ where: { serviceId: id } });
    if (bookingCount > 0) {
      throw new CatalogConflictError("This service has booking history and cannot be deleted. Deactivate it instead.");
    }
    await tx.staffService.deleteMany({ where: { serviceId: id } });
    await tx.service.delete({ where: { id } });
    await recordAuditEvent(
      {
        actorUserId,
        action: "catalog.service.deleted",
        targetType: "Service",
        targetId: id,
        metadata: { name: service.name },
      },
      tx,
    );
  });
}

export async function setStaffServices(actorUserId: string, staffId: string, serviceIds: string[]) {
  return prisma.$transaction(async (tx) => {
    const staff = await tx.staffProfile.findUniqueOrThrow({ where: { id: staffId }, select: { id: true } });
    const current = await tx.staffService.findMany({ where: { staffId }, select: { serviceId: true } });
    const currentIds = new Set(current.map((row) => row.serviceId));
    const nextIds = new Set(serviceIds);

    const toAdd = [...nextIds].filter((id) => !currentIds.has(id));
    const toRemove = [...currentIds].filter((id) => !nextIds.has(id));

    if (toRemove.length > 0) {
      await tx.staffService.deleteMany({ where: { staffId, serviceId: { in: toRemove } } });
    }
    if (toAdd.length > 0) {
      await tx.staffService.createMany({ data: toAdd.map((serviceId) => ({ staffId, serviceId })) });
    }

    if (toAdd.length > 0 || toRemove.length > 0) {
      await recordAuditEvent(
        {
          actorUserId,
          action: "staff.services.updated",
          targetType: "StaffProfile",
          targetId: staff.id,
          metadata: { added: toAdd.length, removed: toRemove.length },
        },
        tx,
      );
    }
  });
}

export async function reorderServices(actorUserId: string, orderedIds: string[]) {
  return prisma.$transaction(async (tx) => {
    const found = await tx.service.findMany({ where: { id: { in: orderedIds } }, select: { id: true } });
    if (found.length !== orderedIds.length) {
      throw new CatalogConflictError("One or more services no longer exist.");
    }
    for (const [index, id] of orderedIds.entries()) {
      await tx.service.update({ where: { id }, data: { sortOrder: index } });
    }
    await recordAuditEvent(
      {
        actorUserId,
        action: "catalog.service.reordered",
        targetType: "Service",
        targetId: orderedIds[0],
        metadata: { orderedIds },
      },
      tx,
    );
  });
}
