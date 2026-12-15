import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ResendVerificationForm } from "@/components/auth/resend-verification";

export const metadata: Metadata = {
  title: "Verify your email",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function VerifyEmailPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Verify your email</h1>
      <Suspense fallback={<p className="mt-4 text-sm text-muted">Loading…</p>}>
        <VerifyEmailMessage searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function VerifyEmailMessage({ searchParams }: { searchParams: SearchParams }) {
  const { error } = await searchParams;

  if (error) {
    return (
      <div className="mt-4 space-y-5">
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          That verification link is invalid or has expired. Enter your email and we will send a new one.
        </p>
        <ResendVerificationForm />
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-5">
      <p className="rounded-xl border border-olive/20 bg-sage px-4 py-3 text-sm text-olive-dark">
        Your email is verified.
      </p>
      <Link
        href="/portal"
        className="inline-flex w-full items-center justify-center rounded-full bg-olive px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-olive-dark"
      >
        Go to your account
      </Link>
      <p className="text-center text-sm text-muted">
        <Link href="/login" className="text-olive underline-offset-4 hover:underline">
          Sign in instead
        </Link>
      </p>
      <details className="text-sm text-muted">
        <summary className="cursor-pointer text-olive">Need a new verification link?</summary>
        <div className="mt-3">
          <ResendVerificationForm />
        </div>
      </details>
    </div>
  );
}
