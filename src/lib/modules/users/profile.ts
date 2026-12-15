import { prisma } from "@/lib/db/prisma";
import type { ProfileInput } from "@/lib/validation/profile";

export async function updateOwnProfile(userId: string, input: ProfileInput) {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const phone = input.phone.trim() === "" ? null : input.phone.trim();
  const name = `${firstName} ${lastName}`;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { firstName, lastName, phone, name },
    });

    await tx.clientProfile.updateMany({
      where: { userId },
      data: { firstName, lastName, phone },
    });
  });

  return { name, phone };
}
