import type { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Under Development",
  robots: { index: false, follow: false },
};

export default function MaintenancePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border border-line bg-white p-8 text-center shadow-sm sm:p-10">
        <Image
          src="/images/primecare-logo.png"
          alt="PrimeCare Massage Therapy"
          width={720}
          height={134}
          className="mx-auto h-12 w-auto"
          priority
        />
        <div className="mx-auto mt-7 h-1 w-14 rounded-full bg-olive" />
        <h1 className="font-display mt-6 text-3xl font-semibold tracking-tight text-ink">
          Under Development
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          We are working on the website. Please check back soon.
        </p>
      </div>
    </main>
  );
}
