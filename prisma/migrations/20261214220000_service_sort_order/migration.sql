-- Additive migration: manual service ordering for the booking page.

ALTER TABLE "Service" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- Backfill a stable order matching the previous display (active first, then name).
WITH ranked AS (
  SELECT "id", ROW_NUMBER() OVER (ORDER BY "isActive" DESC, "name" ASC) - 1 AS rn
  FROM "Service"
)
UPDATE "Service" AS s
SET "sortOrder" = ranked.rn
FROM ranked
WHERE s."id" = ranked."id";
