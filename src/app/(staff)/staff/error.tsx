"use client";

export default function StaffError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-line bg-white p-6 sm:p-8">
      <h1 className="font-display text-xl font-semibold text-ink">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">
        This part of your workspace could not be loaded. Please try again. If it keeps happening, contact the clinic
        office.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 inline-flex items-center justify-center rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
      >
        Try again
      </button>
    </div>
  );
}
