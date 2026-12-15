import type { Metadata } from "next";
import type { ReactNode } from "react";

import { PortalShell } from "@/components/portal/portal-shell";

export const metadata: Metadata = {
  title: "My account",
  robots: { index: false, follow: false },
};

export const instant = false;

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <PortalShell title="My account" portal="/account" roles={["CLIENT", "STAFF", "ADMIN"]}>
      {children}
    </PortalShell>
  );
}