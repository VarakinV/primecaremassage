-- Additive migration: opaque confirmation token for the dedicated confirmation page.

CREATE TABLE "BookingConfirmation" (
    "id" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BookingConfirmation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BookingConfirmation_bookingId_key" ON "BookingConfirmation"("bookingId");
CREATE UNIQUE INDEX "BookingConfirmation_tokenHash_key" ON "BookingConfirmation"("tokenHash");
CREATE INDEX "BookingConfirmation_expiresAt_idx" ON "BookingConfirmation"("expiresAt");

ALTER TABLE "BookingConfirmation"
  ADD CONSTRAINT "BookingConfirmation_bookingId_fkey"
  FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BookingConfirmation" ENABLE ROW LEVEL SECURITY;
