import { prisma } from "@/lib/db/prisma";

export const AVATAR_MAX_BYTES = 1_000_000;
export const AVATAR_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function getAvatar(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { avatarData: true, avatarMime: true, avatarUpdatedAt: true },
  });
}

export async function saveAvatar(userId: string, data: Uint8Array<ArrayBuffer>, mime: string) {
  await prisma.user.update({
    where: { id: userId },
    data: { avatarData: data, avatarMime: mime, avatarUpdatedAt: new Date() },
  });
}

export async function removeAvatar(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: { avatarData: null, avatarMime: null, avatarUpdatedAt: new Date() },
  });
}
