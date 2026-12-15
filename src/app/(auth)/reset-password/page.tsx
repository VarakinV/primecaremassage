import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ResetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Choose a new password</h1>
      <p className="mt-2 text-sm text-muted">Enter a new password for your account.</p>
      <div className="mt-6">
        <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
          <ResetPasswordParams searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function ResetPasswordParams({ searchParams }: { searchParams: SearchParams }) {
  const { token, error } = await searchParams;

  if (error) {
    return (
      <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        This reset link is invalid or has expired.{" "}
        <a href="/forgot-password" className="font-semibold underline underline-offset-2">
          Request a new one
        </a>
        .
      </p>
    );
  }

  if (typeof token !== "string" || token.length === 0) {
    return (
      <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        This page is missing its reset token.{" "}
        <a href="/forgot-password" className="font-semibold underline underline-offset-2">
          Request a reset link
        </a>
        .
      </p>
    );
  }

  return <ResetPasswordForm token={token} />;
}
