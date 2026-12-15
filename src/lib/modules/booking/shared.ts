import { Prisma } from "@/generated/prisma/client";
import { createHash } from "node:crypto";

export class BookingConflictError extends Error {}
export class BookingRuleError extends Error {}

export function hashManageToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function isBookingOverlapError(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (error.message.includes("Booking_staff_blocked_range_excl")) return true;
  const adapter = error.meta?.driverAdapterError;
  if (typeof adapter !== "object" || adapter === null || !("cause" in adapter)) return false;
  const cause = (adapter as { cause?: unknown }).cause;
  if (typeof cause !== "object" || cause === null) return false;
  const code = (cause as { originalCode?: unknown; code?: unknown }).originalCode ??
    (cause as { code?: unknown }).code;
  return code === "23P01";
}
