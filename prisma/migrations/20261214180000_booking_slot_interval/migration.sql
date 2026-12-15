-- Additive migration: configurable booking slot interval (minutes).

ALTER TABLE "ClinicSettings"
  ADD COLUMN "slotIntervalMinutes" INTEGER NOT NULL DEFAULT 15;

ALTER TABLE "ClinicSettings"
  ADD CONSTRAINT "ClinicSettings_slotIntervalMinutes_check"
  CHECK ("slotIntervalMinutes" IN (15, 30, 60, 90, 120));
