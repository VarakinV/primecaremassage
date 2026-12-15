import { createHash } from "node:crypto";

import { prisma } from "@/lib/db/prisma";

const RATE_WINDOW_MS = 15 * 60 * 1000;
const IP_LIMIT = 10;
const EMAIL_LIMIT = 3;

function keyHash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

async function consumeBucket(hash: string, windowStartedAt: Date) {
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "BookingRateLimitBucket" ("keyHash", "windowStartedAt", "count", "updatedAt")
    VALUES (${hash}, ${windowStartedAt}, 1, CURRENT_TIMESTAMP)
    ON CONFLICT ("keyHash") DO UPDATE SET
      "count" = CASE
        WHEN "BookingRateLimitBucket"."windowStartedAt" = EXCLUDED."windowStartedAt"
          THEN "BookingRateLimitBucket"."count" + 1
        ELSE 1
      END,
      "windowStartedAt" = EXCLUDED."windowStartedAt",
      "updatedAt" = CURRENT_TIMESTAMP
    RETURNING "count"
  `;
  return rows[0]?.count ?? Number.MAX_SAFE_INTEGER;
}

export async function checkGuestBookingRateLimit(ipAddress: string, email: string) {
  const now = Date.now();
  const windowStart = new Date(Math.floor(now / RATE_WINDOW_MS) * RATE_WINDOW_MS);
  await prisma.bookingRateLimitBucket.deleteMany({
    where: { windowStartedAt: { lt: new Date(now - 24 * 60 * 60 * 1000) } },
  });

  const ipCount = await consumeBucket(keyHash(`booking-ip:${ipAddress || "unknown"}`), windowStart);
  const emailCount = await consumeBucket(keyHash(`booking-email:${email.trim().toLowerCase()}`), windowStart);
  return ipCount <= IP_LIMIT && emailCount <= EMAIL_LIMIT;
}
