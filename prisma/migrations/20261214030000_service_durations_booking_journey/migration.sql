-- Additive migration: per-duration pricing and booking entry-point settings.

-- CreateEnum
CREATE TYPE "BookingJourney" AS ENUM ('SERVICE_FIRST', 'PRACTITIONER_FIRST');

-- Booking entry-point settings on ClinicSettings
ALTER TABLE "ClinicSettings"
  ADD COLUMN "onlineBookingEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "enableServiceFirst" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "enablePractitionerFirst" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "defaultBookingJourney" "BookingJourney" NOT NULL DEFAULT 'SERVICE_FIRST';

-- ServiceDuration table
CREATE TABLE "ServiceDuration" (
    "id" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "priceCad" DECIMAL(10,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "ServiceDuration_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ServiceDuration_values_check" CHECK ("durationMinutes" BETWEEN 15 AND 240 AND "priceCad" >= 0)
);

CREATE UNIQUE INDEX "ServiceDuration_serviceId_durationMinutes_key" ON "ServiceDuration"("serviceId", "durationMinutes");
CREATE INDEX "ServiceDuration_serviceId_isActive_sortOrder_idx" ON "ServiceDuration"("serviceId", "isActive", "sortOrder");

ALTER TABLE "ServiceDuration"
  ADD CONSTRAINT "ServiceDuration_serviceId_fkey"
  FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill one duration per existing service from its current duration and price.
INSERT INTO "ServiceDuration" ("id", "serviceId", "durationMinutes", "priceCad", "isActive", "sortOrder", "createdAt", "updatedAt")
SELECT gen_random_uuid(), s."id", s."durationMinutes", s."priceCad", true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Service" s;

-- Link bookings to the chosen duration (nullable so historical rows remain valid).
ALTER TABLE "Booking" ADD COLUMN "serviceDurationId" UUID;
CREATE INDEX "Booking_serviceDurationId_idx" ON "Booking"("serviceDurationId");
ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_serviceDurationId_fkey"
  FOREIGN KEY ("serviceDurationId") REFERENCES "ServiceDuration"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Keep the server-only Prisma access model consistent with the other app tables.
ALTER TABLE "ServiceDuration" ENABLE ROW LEVEL SECURITY;
