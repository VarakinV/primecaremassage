CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW');
CREATE TYPE "BookingTherapistSelection" AS ENUM ('SPECIFIC', 'ANY_AVAILABLE');
CREATE TYPE "BookingGenderPreference" AS ENUM ('ANY', 'FEMALE', 'MALE');
CREATE TYPE "EmailNotificationType" AS ENUM ('BOOKING_CONFIRMATION', 'BOOKING_CANCELLATION', 'CLINIC_NEW_BOOKING', 'CLINIC_CANCELLATION', 'CLIENT_INVITATION');
CREATE TYPE "EmailNotificationStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

CREATE TABLE "Booking" (
    "id" UUID NOT NULL,
    "bookingNumber" VARCHAR(32) NOT NULL,
    "clientProfileId" UUID NOT NULL,
    "serviceId" UUID NOT NULL,
    "staffId" UUID NOT NULL,
    "createdByUserId" UUID,
    "cancelledByUserId" UUID,
    "startsAt" TIMESTAMPTZ(6) NOT NULL,
    "endsAt" TIMESTAMPTZ(6) NOT NULL,
    "blockedStartsAt" TIMESTAMPTZ(6) NOT NULL,
    "blockedEndsAt" TIMESTAMPTZ(6) NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
    "therapistSelection" "BookingTherapistSelection" NOT NULL DEFAULT 'ANY_AVAILABLE',
    "genderPreference" "BookingGenderPreference" NOT NULL DEFAULT 'ANY',
    "clientNameSnapshot" TEXT NOT NULL,
    "clientEmailSnapshot" TEXT NOT NULL,
    "clientPhoneSnapshot" TEXT,
    "serviceNameSnapshot" TEXT NOT NULL,
    "staffNameSnapshot" TEXT NOT NULL,
    "durationMinutesSnapshot" INTEGER NOT NULL,
    "priceCadSnapshot" DECIMAL(10,2) NOT NULL,
    "bufferBeforeMinutesSnapshot" INTEGER NOT NULL,
    "bufferAfterMinutesSnapshot" INTEGER NOT NULL,
    "subtotalCad" DECIMAL(10,2) NOT NULL,
    "taxTotalCad" DECIMAL(10,2) NOT NULL,
    "totalCad" DECIMAL(10,2) NOT NULL,
    "manageTokenHash" CHAR(64),
    "manageLinkExpiresAt" TIMESTAMPTZ(6),
    "cancelledAt" TIMESTAMPTZ(6),
    "cancellationReason" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Booking_time_snapshot_check" CHECK (
      "startsAt" < "endsAt"
      AND "blockedStartsAt" <= "startsAt"
      AND "blockedEndsAt" >= "endsAt"
      AND "blockedStartsAt" < "blockedEndsAt"
      AND "durationMinutesSnapshot" BETWEEN 15 AND 240
      AND "bufferBeforeMinutesSnapshot" BETWEEN 0 AND 60
      AND "bufferAfterMinutesSnapshot" BETWEEN 0 AND 60
      AND "priceCadSnapshot" >= 0
      AND "subtotalCad" >= 0
      AND "taxTotalCad" >= 0
      AND "totalCad" = "subtotalCad" + "taxTotalCad"
      AND (("manageTokenHash" IS NULL AND "manageLinkExpiresAt" IS NULL)
        OR ("manageTokenHash" IS NOT NULL AND "manageLinkExpiresAt" IS NOT NULL))
    ),
    CONSTRAINT "Booking_staff_blocked_range_excl" EXCLUDE USING gist (
      "staffId" WITH =,
      tstzrange("blockedStartsAt", "blockedEndsAt", '[)') WITH &&
    ) WHERE ("status" = 'CONFIRMED')
);

CREATE TABLE "BookingTaxSnapshot" (
    "id" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "ratePercent" DECIMAL(7,4) NOT NULL,
    "amountCad" DECIMAL(10,2) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BookingTaxSnapshot_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "BookingTaxSnapshot_values_check" CHECK ("ratePercent" BETWEEN 0 AND 100 AND "amountCad" >= 0)
);

CREATE TABLE "BookingStatusHistory" (
    "id" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "previousStatus" "BookingStatus",
    "newStatus" "BookingStatus" NOT NULL,
    "changedByUserId" UUID,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BookingStatusHistory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EmailNotificationLog" (
    "id" UUID NOT NULL,
    "type" "EmailNotificationType" NOT NULL,
    "status" "EmailNotificationStatus" NOT NULL DEFAULT 'PENDING',
    "recipientEmail" TEXT NOT NULL,
    "bookingId" UUID,
    "clientProfileId" UUID,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "sentAt" TIMESTAMPTZ(6),
    "lastErrorCode" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "EmailNotificationLog_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "EmailNotificationLog_attempts_check" CHECK ("attempts" >= 0)
);

CREATE UNIQUE INDEX "Booking_bookingNumber_key" ON "Booking"("bookingNumber");
CREATE UNIQUE INDEX "Booking_manageTokenHash_key" ON "Booking"("manageTokenHash");
CREATE INDEX "Booking_clientProfileId_startsAt_idx" ON "Booking"("clientProfileId", "startsAt");
CREATE INDEX "Booking_staffId_startsAt_idx" ON "Booking"("staffId", "startsAt");
CREATE INDEX "Booking_serviceId_startsAt_idx" ON "Booking"("serviceId", "startsAt");
CREATE INDEX "Booking_status_startsAt_idx" ON "Booking"("status", "startsAt");
CREATE INDEX "Booking_createdByUserId_idx" ON "Booking"("createdByUserId");
CREATE INDEX "Booking_cancelledByUserId_idx" ON "Booking"("cancelledByUserId");
CREATE INDEX "BookingTaxSnapshot_bookingId_idx" ON "BookingTaxSnapshot"("bookingId");
CREATE INDEX "BookingStatusHistory_bookingId_createdAt_idx" ON "BookingStatusHistory"("bookingId", "createdAt");
CREATE INDEX "EmailNotificationLog_bookingId_createdAt_idx" ON "EmailNotificationLog"("bookingId", "createdAt");
CREATE INDEX "EmailNotificationLog_clientProfileId_createdAt_idx" ON "EmailNotificationLog"("clientProfileId", "createdAt");
CREATE INDEX "EmailNotificationLog_status_createdAt_idx" ON "EmailNotificationLog"("status", "createdAt");

ALTER TABLE "Booking" ADD CONSTRAINT "Booking_clientProfileId_fkey" FOREIGN KEY ("clientProfileId") REFERENCES "ClientProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "StaffProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_cancelledByUserId_fkey" FOREIGN KEY ("cancelledByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BookingTaxSnapshot" ADD CONSTRAINT "BookingTaxSnapshot_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingStatusHistory" ADD CONSTRAINT "BookingStatusHistory_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingStatusHistory" ADD CONSTRAINT "BookingStatusHistory_changedByUserId_fkey" FOREIGN KEY ("changedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EmailNotificationLog" ADD CONSTRAINT "EmailNotificationLog_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EmailNotificationLog" ADD CONSTRAINT "EmailNotificationLog_clientProfileId_fkey" FOREIGN KEY ("clientProfileId") REFERENCES "ClientProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Booking" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BookingTaxSnapshot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BookingStatusHistory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EmailNotificationLog" ENABLE ROW LEVEL SECURITY;
