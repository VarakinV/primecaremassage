CREATE TABLE "ClientInvitation" (
    "id" UUID NOT NULL,
    "clientProfileId" UUID NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "consumedAt" TIMESTAMPTZ(6),
    "revokedAt" TIMESTAMPTZ(6),
    "createdByUserId" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClientInvitation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ClientInvitation_expiry_check" CHECK ("expiresAt" > "createdAt"),
    CONSTRAINT "ClientInvitation_clientProfileId_fkey" FOREIGN KEY ("clientProfileId") REFERENCES "ClientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ClientInvitation_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ClientInvitation_tokenHash_key" ON "ClientInvitation"("tokenHash");
CREATE UNIQUE INDEX "ClientInvitation_one_open_per_profile_key" ON "ClientInvitation"("clientProfileId") WHERE "consumedAt" IS NULL AND "revokedAt" IS NULL;
CREATE INDEX "ClientInvitation_clientProfileId_createdAt_idx" ON "ClientInvitation"("clientProfileId", "createdAt");
CREATE INDEX "ClientInvitation_expiresAt_idx" ON "ClientInvitation"("expiresAt");

ALTER TABLE "ClientInvitation" ENABLE ROW LEVEL SECURITY;
