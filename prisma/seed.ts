import "dotenv/config";

import { prisma } from "../src/lib/db/prisma";
import { ensureRoles } from "../src/lib/modules/users/profiles";

async function main() {
  await ensureRoles();

  const clinic = {
    id: 1,
    name: "PrimeCare Massage Therapy",
    timezone: "America/Edmonton",
    currency: "CAD",
  };

  await prisma.clinicSettings.upsert({
    where: { id: clinic.id },
    create: clinic,
    update: {},
  });

  console.log("Seed complete: roles and clinic settings are present.");
}

main()
  .catch((error: unknown) => {
    console.error("Seed failed:", error instanceof Error ? error.message : "unknown error");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
