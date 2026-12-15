export default function StaffLoading() {
  return (
    <div className="flex items-center gap-3 py-10 text-sm text-muted" role="status" aria-live="polite">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-olive" aria-hidden />
      Loading…
    </div>
  );
}
