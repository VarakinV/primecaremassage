import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="flex justify-center border-b border-line/70 px-6 py-5">
        <Link href="/" aria-label={`${siteConfig.name} — home`} className="inline-flex">
          <Image
            src="/images/primecare-logo.png"
            alt={siteConfig.name}
            width={720}
            height={134}
            className="h-12 w-auto"
            priority
          />
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-md">
          <div className="rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8">{children}</div>
          <p className="mt-6 text-center text-xs text-muted">
            <Link href="/" className="underline-offset-4 hover:underline">
              ← Back to the website
            </Link>
            <span aria-hidden className="px-2 text-line">
              ·
            </span>
            <a href={siteConfig.contact.phoneHref} className="underline-offset-4 hover:underline">
              {siteConfig.contact.phoneDisplay}
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
