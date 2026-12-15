-- Additive migration: appointment reminder notification types.

ALTER TYPE "EmailNotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_REMINDER_24H';
ALTER TYPE "EmailNotificationType" ADD VALUE IF NOT EXISTS 'BOOKING_REMINDER_2H';
