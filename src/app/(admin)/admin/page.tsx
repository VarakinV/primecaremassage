import Link from "next/link";

export default function AdminPage() {
  const sections = [
    {
      href: "/admin/client",
      title: "Clients",
      body: "Add client profiles, update contact details, and invite clients to set up an account.",
    },
    {
      href: "/admin/bookings",
      title: "Bookings",
      body: "Create appointments, review booking details, and assign or reassign therapists.",
    },
    {
      href: "/admin/services",
      title: "Services",
      body: "Create and edit bookable services: duration, price, buffers, category and availability.",
    },
    {
      href: "/admin/service-categories",
      title: "Service categories",
      body: "Group services into categories and activate or deactivate a whole group.",
    },
    {
      href: "/admin/staff",
      title: "Therapists",
      body: "Add therapists, set their gender and display name, and assign the services they offer.",
    },
    {
      href: "/admin/audit",
      title: "Audit log",
      body: "Review who changed services, categories and therapist records, and when.",
    },
    {
      href: "/staff/calendar",
      title: "My therapist calendar",
      body: "If you also have a therapist profile, connect your own Google Calendar so your busy times block booking.",
    },
  ];

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold text-ink">Dashboard</h1>
      <p className="mt-1 text-sm text-muted">
        Manage the clinic&apos;s booking catalog and therapists. Client booking arrives in the next release.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {sections.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="rounded-2xl border border-line bg-white p-6 transition-colors hover:border-olive"
          >
            <h2 className="font-semibold text-ink">{section.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{section.body}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
