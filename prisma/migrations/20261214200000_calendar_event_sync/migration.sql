-- Additive migration: Google Calendar event sync outbox + practitioner notifications.

ALTER TYPE "EmailNotificationType" ADD VALUE IF NOT EXISTS 'STAFF_NEW_BOOKING';
ALTER TYPE "EmailNotificationType" ADD VALUE IF NOT EXISTS 'STAFF_CANCELLATION';

CREATE TYPE "CalendarSyncAction" AS ENUM ('CREATE', 'UPDATE', 'DELETE');
CREATE TYPE "CalendarSyncStatus" AS ENUM ('PENDING', 'PROCESSING', 'SYNCED', 'FAILED', 'RETRY_SCHEDULED');

CREATE TABLE "BookingCalendarEvent" (
    "id" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "staffId" UUID NOT NULL,
    "eventId" TEXT NOT NULL,
    "htmlLink" TEXT,
    "lastSyncedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "BookingCalendarEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BookingCalendarEvent_bookingId_staffId_key"
  ON "BookingCalendarEvent"("bookingId", "staffId");
CREATE INDEX "BookingCalendarEvent_staffId_idx" ON "BookingCalendarEvent"("staffId");

ALTER TABLE "BookingCalendarEvent"
  ADD CONSTRAINT "BookingCalendarEvent_bookingId_fkey"
  FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingCalendarEvent"
  ADD CONSTRAINT "BookingCalendarEvent_staffId_fkey"
  FOREIGN KEY ("staffId") REFERENCES "StaffProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CalendarSyncJob" (
    "id" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "staffId" UUID NOT NULL,
    "action" "CalendarSyncAction" NOT NULL,
    "status" "CalendarSyncStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "CalendarSyncJob_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CalendarSyncJob_status_nextAttemptAt_idx" ON "CalendarSyncJob"("status", "nextAttemptAt");
CREATE INDEX "CalendarSyncJob_bookingId_idx" ON "CalendarSyncJob"("bookingId");

ALTER TABLE "CalendarSyncJob"
  ADD CONSTRAINT "CalendarSyncJob_bookingId_fkey"
  FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CalendarSyncJob"
  ADD CONSTRAINT "CalendarSyncJob_staffId_fkey"
  FOREIGN KEY ("staffId") REFERENCES "StaffProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BookingCalendarEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CalendarSyncJob" ENABLE ROW LEVEL SECURITY;
