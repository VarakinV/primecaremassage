export const siteConfig = {
  name: "PrimeCare Massage Therapy",
  shortName: "PrimeCare",
  tagline: "Massage therapy and sauna wellness in SE Calgary",
  description:
    "PrimeCare Massage Therapy is a small massage therapy clinic in southeast Calgary offering therapeutic, deep tissue, cupping, hot stone, prenatal, and manual lymph drainage massage, plus a sauna.",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://primecaremassage.ca").replace(
    /\/$/,
    "",
  ),
  contact: {
    phoneDisplay: "(825) 365-7757",
    phoneHref: "tel:+18253657757",
    email: "primecare_massage@outlook.com",
    emailHref: "mailto:primecare_massage@outlook.com",
  },
  address: {
    street: "19830 44 Street SE",
    city: "Calgary",
    region: "AB",
    regionName: "Alberta",
    postalCode: "T3M 4B5",
    country: "CA",
    countryName: "Canada",
    full: "19830 44 Street SE, Calgary, AB T3M 4B5",
    latitude: 50.873471,
    longitude: -113.943793,
    mapsHref:
      "https://www.google.com/maps/search/?api=1&query=50.873471%2C-113.943793",
    embedSrc:
      "https://maps.google.com/maps?q=50.873471%2C-113.943793&z=17&output=embed",
  },
  hours: {
    isPlaceholder: true,
    note: "Opening hours are being finalized. You can also reach us by phone or email to confirm availability before you visit.",
  },
} as const;

export type NavItem = {
  label: string;
  href: string;
};

export const mainNav: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Services", href: "/services" },
  { label: "Contact", href: "/contact" },
];

export const bookingHref = "/contact";
