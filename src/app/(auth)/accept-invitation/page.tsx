import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AcceptInvitationForm } from "@/components/auth/accept-invitation-form";
import { getClientInvitationPreview } from "@/lib/modules/clients/client-invitations";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const metadata: Metadata = {
  title: "Set up your client account",
  robots: { index: false, follow: false },
};

export default function AcceptInvitationPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Set up your account</h1>
      <p className="mt-2 text-sm text-muted">Choose a password to manage your PrimeCare bookings.</p>
      <div className="mt-6">
        <Suspense fallback={<p className="text-sm text-muted">Checking your invitation…</p>}>
          <InvitationContent searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function InvitationContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const rawToken = params.token;
  const token = Array.isArray(rawToken) ? rawToken[0] : rawToken;
  const invitation = token ? await getClientInvitationPreview(token) : null;

  if (!token || !invitation) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          This invitation is invalid, expired, or already used. Contact the clinic for a new invitation.
        </p>
        <Link href="/login" className="text-sm font-medium text-olive underline-offset-4 hover:underline">
          Go to sign in
        </Link>
      </div>
    );
  }

  return <AcceptInvitationForm token={token} email={invitation.email} />;
}
