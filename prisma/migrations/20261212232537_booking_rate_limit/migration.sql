CREATE TABLE "BookingRateLimitBucket" (
    "keyHash" CHAR(64) NOT NULL,
    "windowStartedAt" TIMESTAMPTZ(6) NOT NULL,
    "count" INTEGER NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "BookingRateLimitBucket_pkey" PRIMARY KEY ("keyHash"),
    CONSTRAINT "BookingRateLimitBucket_count_check" CHECK ("count" >= 0)
);

CREATE INDEX "BookingRateLimitBucket_windowStartedAt_idx" ON "BookingRateLimitBucket"("windowStartedAt");

ALTER TABLE "BookingRateLimitBucket" ENABLE ROW LEVEL SECURITY;
