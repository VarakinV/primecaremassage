import { Suspense, type ReactNode } from "react";

import { ToastProvider } from "@/components/ui/toaster";
import { prisma } from "@/lib/db/prisma";
import { requireRole } from "@/lib/modules/auth/guards";

import { AdminChrome } from "./admin-chrome";

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-cream">
          <div className="h-14 border-b border-line bg-white" />
        </div>
      }
    >
      <ToastProvider>
        <AdminFrame>{children}</AdminFrame>
      </ToastProvider>
    </Suspense>
  );
}

async function AdminFrame({ children }: { children: ReactNode }) {
  const context = await requireRole(["ADMIN"], "/admin");
  const staffProfile = await prisma.staffProfile.findUnique({
    where: { userId: context.user.id },
    select: { id: true },
  });

  return (
    <AdminChrome
      hasStaffProfile={Boolean(staffProfile)}
      user={{
        name: context.user.name,
        email: context.user.email,
        avatarUrl: context.avatarVersion ? `/api/avatar/${context.user.id}?v=${context.avatarVersion}` : null,
      }}
    >
      {children}
    </AdminChrome>
  );
}
