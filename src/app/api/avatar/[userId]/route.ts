import { NextResponse } from "next/server";

import { getAvatar } from "@/lib/modules/users/avatar";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  if (!UUID.test(userId)) {
    return new NextResponse(null, { status: 404 });
  }
  const avatar = await getAvatar(userId);
  if (!avatar?.avatarData) {
    return new NextResponse(null, { status: 404 });
  }
  return new NextResponse(new Uint8Array(avatar.avatarData), {
    headers: {
      "Content-Type": avatar.avatarMime ?? "image/jpeg",
      "Cache-Control": "public, max-age=60",
    },
  });
}
