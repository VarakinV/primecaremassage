import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getAuthContext } from "@/lib/modules/auth/guards";

export const metadata: Metadata = {
  title: "My account",
  robots: { index: false, follow: false },
};

export default function PortalPage() {
  return (
    <Suspense fallback={null}>
      <PortalRedirect />
    </Suspense>
  );
}

async function PortalRedirect(): Promise<null> {
  const context = await getAuthContext();
  if (!context) redirect("/login?next=/portal");
  if (context.roles.includes("ADMIN")) redirect("/admin");
  if (context.roles.includes("STAFF")) redirect("/staff");
  redirect("/account");
}
