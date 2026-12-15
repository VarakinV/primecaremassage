import type { Metadata } from "next";
import type { ReactNode } from "react";

import { StaffShell } from "@/components/staff/staff-shell";

export const metadata: Metadata = {
  title: "Staff",
  robots: { index: false, follow: false },
};

export const instant = false;

export default function StaffLayout({ children }: { children: ReactNode }) {
  return <StaffShell>{children}</StaffShell>;
}
