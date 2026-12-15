import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { UserMenu } from "@/components/admin/user-menu";
import { ProfileForms } from "@/components/profile/profile-forms";
import { ToastProvider } from "@/components/ui/toaster";
import { requireAuth } from "@/lib/modules/auth/guards";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "My profile",
  robots: { index: false, follow: false },
};

export default function MyProfilePage() {
  return (
    <ToastProvider>
      <div className="min-h-screen bg-cream">
        <Suspense
          fallback={
            <div className="flex min-h-screen flex-col bg-cream">
              <div className="h-16 border-b border-line bg-white" />
            </div>
          }
        >
          <ProfileContent />
        </Suspense>
      </div>
    </ToastProvider>
  );
}

async function ProfileContent() {
  const context = await requireAuth("/my-profile");
  const avatarUrl = context.avatarVersion ? `/api/avatar/${context.user.id}?v=${context.avatarVersion}` : null;

  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="inline-flex" aria-label={`${siteConfig.name} — home`}>
            <Image
              src="/images/primecare-logo.png"
              alt={siteConfig.name}
              width={720}
              height={134}
              className="h-9 w-auto"
              priority
            />
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/portal"
              className="hidden text-sm font-medium text-olive underline-offset-4 hover:underline sm:inline"
            >
              Back to portal
            </Link>
            <UserMenu name={context.user.name} email={context.user.email} avatarUrl={avatarUrl} />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8">
        <h1 className="font-display text-2xl font-semibold text-ink">My profile</h1>
        <p className="mt-1 text-sm text-muted">Update your details, photo, and password.</p>
        <div className="mt-6">
          <ProfileForms
            avatarUrl={avatarUrl}
            user={{
              name: context.user.name,
              firstName: context.user.firstName,
              lastName: context.user.lastName,
              phone: context.user.phone,
              email: context.user.email,
            }}
          />
        </div>
      </main>
    </>
  );
}
