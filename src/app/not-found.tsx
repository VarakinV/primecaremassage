import Image from "next/image";
import Link from "next/link";

import { siteConfig } from "@/lib/site-config";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center px-5 sm:px-8">
          <Link href="/" aria-label={`${siteConfig.name} — home`}>
            <Image
              src="/images/primecare-logo.png"
              alt={siteConfig.name}
              width={720}
              height={134}
              className="h-9 w-auto"
              priority
            />
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-5 py-16 text-center sm:px-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-olive">404</p>
        <h1 className="font-display mt-3 text-3xl font-semibold text-ink sm:text-4xl">Page not found</h1>
        <p className="mt-3 max-w-md text-muted">
          The page you are looking for may have moved or no longer exists.
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-olive px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
          >
            Back Home
          </Link>
          <Link
            href="/book"
            className="inline-flex items-center justify-center rounded-full border border-line bg-white px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-cream"
          >
            Book an appointment
          </Link>
        </div>
      </main>
    </div>
  );
}
