CREATE TYPE "ManageLinkExpiryMode" AS ENUM ('APPOINTMENT_START', 'APPOINTMENT_END', 'FIXED_DAYS');

ALTER TABLE "ClinicSettings"
ADD COLUMN "advanceWindowDays" INTEGER,
ADD COLUMN "cancellationCutoffHours" INTEGER NOT NULL DEFAULT 24,
ADD COLUMN "leadTimeHours" INTEGER,
ADD COLUMN "manageLinkExpiryDays" INTEGER,
ADD COLUMN "manageLinkExpiryMode" "ManageLinkExpiryMode" NOT NULL DEFAULT 'APPOINTMENT_START';

CREATE TABLE "ClinicOperatingHours" (
    "id" UUID NOT NULL,
    "dayOfWeek" SMALLINT NOT NULL,
    "startMinute" SMALLINT NOT NULL,
    "endMinute" SMALLINT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClinicOperatingHours_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ClinicOperatingHours_time_range_check" CHECK (
      "dayOfWeek" BETWEEN 0 AND 6
      AND "startMinute" BETWEEN 0 AND 1439
      AND "endMinute" BETWEEN 1 AND 1440
      AND "endMinute" > "startMinute"
    )
);

CREATE TABLE "ClinicClosure" (
    "id" UUID NOT NULL,
    "name" TEXT,
    "startDate" DATE NOT NULL,
    "startMinute" SMALLINT NOT NULL DEFAULT 0,
    "endDate" DATE NOT NULL,
    "endMinute" SMALLINT NOT NULL DEFAULT 1440,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "ClinicClosure_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ClinicClosure_time_range_check" CHECK (
      "startMinute" BETWEEN 0 AND 1439
      AND "endMinute" BETWEEN 1 AND 1440
      AND (
        "startDate" < "endDate"
        OR ("startDate" = "endDate" AND "endMinute" > "startMinute")
      )
    )
);

CREATE TABLE "Tax" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "ratePercent" DECIMAL(7,4) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "Tax_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Tax_rate_percent_check" CHECK ("ratePercent" BETWEEN 0 AND 100)
);

ALTER TABLE "ClinicSettings"
ADD CONSTRAINT "ClinicSettings_booking_policy_check" CHECK (
  ("leadTimeHours" IS NULL OR "leadTimeHours" BETWEEN 0 AND 720)
  AND ("advanceWindowDays" IS NULL OR "advanceWindowDays" BETWEEN 1 AND 365)
  AND "cancellationCutoffHours" BETWEEN 0 AND 720
  AND (
    (
      "manageLinkExpiryMode" = 'FIXED_DAYS'
      AND "manageLinkExpiryDays" IS NOT NULL
      AND "manageLinkExpiryDays" BETWEEN 1 AND 3650
    )
    OR (
      "manageLinkExpiryMode" <> 'FIXED_DAYS'
      AND "manageLinkExpiryDays" IS NULL
    )
  )
);

CREATE INDEX "ClinicOperatingHours_dayOfWeek_startMinute_idx" ON "ClinicOperatingHours"("dayOfWeek", "startMinute");
CREATE INDEX "ClinicClosure_isActive_startDate_endDate_idx" ON "ClinicClosure"("isActive", "startDate", "endDate");
CREATE UNIQUE INDEX "Tax_name_key" ON "Tax"("name");
CREATE INDEX "Tax_isActive_sortOrder_idx" ON "Tax"("isActive", "sortOrder");

ALTER TABLE "ClinicOperatingHours" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ClinicClosure" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Tax" ENABLE ROW LEVEL SECURITY;
