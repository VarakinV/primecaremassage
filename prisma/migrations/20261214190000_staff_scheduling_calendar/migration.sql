-- Additive migration: per-staff availability, blackouts, and Google Calendar integration.

CREATE TABLE "StaffAvailability" (
    "id" UUID NOT NULL,
    "staffId" UUID NOT NULL,
    "dayOfWeek" SMALLINT NOT NULL,
    "startMinute" SMALLINT NOT NULL,
    "endMinute" SMALLINT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StaffAvailability_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StaffAvailability_window_check"
      CHECK ("dayOfWeek" BETWEEN 0 AND 6 AND "startMinute" >= 0 AND "endMinute" <= 1440 AND "startMinute" < "endMinute")
);

CREATE INDEX "StaffAvailability_staffId_dayOfWeek_startMinute_idx"
  ON "StaffAvailability"("staffId", "dayOfWeek", "startMinute");

ALTER TABLE "StaffAvailability"
  ADD CONSTRAINT "StaffAvailability_staffId_fkey"
  FOREIGN KEY ("staffId") REFERENCES "StaffProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "StaffBlackout" (
    "id" UUID NOT NULL,
    "staffId" UUID NOT NULL,
    "name" TEXT,
    "startDate" DATE NOT NULL,
    "startMinute" SMALLINT NOT NULL DEFAULT 0,
    "endDate" DATE NOT NULL,
    "endMinute" SMALLINT NOT NULL DEFAULT 1440,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "StaffBlackout_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StaffBlackout_window_check"
      CHECK ("startMinute" >= 0 AND "endMinute" <= 1440 AND "endDate" >= "startDate")
);

CREATE INDEX "StaffBlackout_staffId_isActive_startDate_endDate_idx"
  ON "StaffBlackout"("staffId", "isActive", "startDate", "endDate");

ALTER TABLE "StaffBlackout"
  ADD CONSTRAINT "StaffBlackout_staffId_fkey"
  FOREIGN KEY ("staffId") REFERENCES "StaffProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "CalendarIntegrationStatus" AS ENUM ('CONNECTED', 'RECONNECT_REQUIRED', 'REVOKED');

CREATE TABLE "StaffCalendarIntegration" (
    "id" UUID NOT NULL,
    "staffId" UUID NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'GOOGLE',
    "accountEmail" TEXT,
    "calendarId" TEXT NOT NULL DEFAULT 'primary',
    "refreshTokenEnc" TEXT NOT NULL,
    "accessTokenEnc" TEXT,
    "accessTokenExpiresAt" TIMESTAMPTZ(6),
    "scope" TEXT,
    "status" "CalendarIntegrationStatus" NOT NULL DEFAULT 'CONNECTED',
    "lastSyncedAt" TIMESTAMPTZ(6),
    "lastError" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "StaffCalendarIntegration_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StaffCalendarIntegration_staffId_key" ON "StaffCalendarIntegration"("staffId");
CREATE INDEX "StaffCalendarIntegration_status_idx" ON "StaffCalendarIntegration"("status");

ALTER TABLE "StaffCalendarIntegration"
  ADD CONSTRAINT "StaffCalendarIntegration_staffId_fkey"
  FOREIGN KEY ("staffId") REFERENCES "StaffProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "StaffAvailability" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StaffBlackout" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StaffCalendarIntegration" ENABLE ROW LEVEL SECURITY;
