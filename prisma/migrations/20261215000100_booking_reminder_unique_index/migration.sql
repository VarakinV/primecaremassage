-- Additive migration: one reminder of each kind per booking (idempotency guard).

CREATE UNIQUE INDEX "EmailNotificationLog_booking_reminder_unique"
  ON "EmailNotificationLog" ("bookingId", "type")
  WHERE "type" IN ('BOOKING_REMINDER_24H', 'BOOKING_REMINDER_2H');
