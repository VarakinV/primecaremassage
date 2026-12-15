-- Additive migration: user headshot storage.

ALTER TABLE "User"
  ADD COLUMN "avatarData" BYTEA,
  ADD COLUMN "avatarMime" TEXT,
  ADD COLUMN "avatarUpdatedAt" TIMESTAMPTZ(6);
