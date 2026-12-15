import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import type { RoleName } from "@/generated/prisma/client";
import { requireRole } from "@/lib/modules/auth/guards";
import { siteConfig } from "@/lib/site-config";
import { ToastProvider } from "@/components/ui/toaster";

import { UserMenu } from "@/components/admin/user-menu";

type PortalShellProps = {
  title: string;
  portal: string;
  roles: RoleName[];
  children: ReactNode;
};

export function PortalShell({ title, portal, roles, children }: PortalShellProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-cream">
          <div className="h-16 border-b border-line bg-white" />
        </div>
      }
    >
      <ToastProvider>
        <PortalGuard title={title} portal={portal} roles={roles}>
          {children}
        </PortalGuard>
      </ToastProvider>
    </Suspense>
  );
}

async function PortalGuard({
  title,
  portal,
  roles,
  children,
}: {
  title: string;
  portal: string;
  roles: RoleName[];
  children: ReactNode;
}) {
  const context = await requireRole(roles, portal);
  const { user, roles: userRoles } = context;

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3" aria-label={`${siteConfig.name} — home`}>
            <Image
              src="/images/primecare-logo.png"
              alt={siteConfig.name}
              width={720}
              height={134}
              className="h-9 w-auto"
              priority
            />
            <span className="hidden h-6 w-px bg-line sm:block" aria-hidden />
            <span className="hidden text-sm font-medium tracking-wide text-muted sm:inline">{title}</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-muted sm:inline">{userRoles.join(", ").toLowerCase()}</span>
          <UserMenu
            name={user.name}
            email={user.email}
            avatarUrl={context.avatarVersion ? `/api/avatar/${context.user.id}?v=${context.avatarVersion}` : null}
          />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8">{children}</main>
    </div>
  );
}
