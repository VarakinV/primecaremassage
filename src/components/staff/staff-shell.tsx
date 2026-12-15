import { Suspense, type ReactNode } from "react";

import { ToastProvider } from "@/components/ui/toaster";
import { requireRole } from "@/lib/modules/auth/guards";

import { StaffChrome } from "./staff-chrome";

export function StaffShell({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-cream">
          <div className="flex items-center gap-3 text-sm text-muted" role="status" aria-live="polite">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-olive" aria-hidden />
            Loading your workspace…
          </div>
        </div>
      }
    >
      <ToastProvider>
        <StaffFrame>{children}</StaffFrame>
      </ToastProvider>
    </Suspense>
  );
}

async function StaffFrame({ children }: { children: ReactNode }) {
  const context = await requireRole(["STAFF", "ADMIN"], "/staff");

  return (
    <StaffChrome
      isAdmin={context.roles.includes("ADMIN")}
      user={{
        name: context.user.name,
        email: context.user.email,
        avatarUrl: context.avatarVersion ? `/api/avatar/${context.user.id}?v=${context.avatarVersion}` : null,
      }}
    >
      {children}
    </StaffChrome>
  );
}
