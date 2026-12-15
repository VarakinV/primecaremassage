export function StaffNoProfile() {
  return (
    <div className="rounded-2xl border border-line bg-white p-6">
      <h1 className="font-display text-xl font-semibold text-ink">Therapist profile not set up</h1>
      <p className="mt-2 text-sm text-muted">
        Your account does not have a therapist profile yet. Ask an administrator to add you on the Therapists page,
        then reload this page.
      </p>
    </div>
  );
}
