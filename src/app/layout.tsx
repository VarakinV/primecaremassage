import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import "./globals.css";

import { siteConfig } from "@/lib/site-config";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name} | Massage & Sauna in SE Calgary`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  keywords: [
    "massage therapy Calgary",
    "massage therapist SE Calgary",
    "Therapeutic Massage Calgary",
    "Deep Tissue Massage Calgary",
    "Hot Stone Massage Calgary",
    "Cupping Massage Calgary",
    "Prenatal Massage Calgary",
    "Manual Lymph Drainage Calgary",
    "sauna Calgary",
    "Massage near Mahogany Calgary",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_CA",
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: `${siteConfig.name} | Massage & Sauna in SE Calgary`,
    description: siteConfig.description,
    images: [{ url: "/images/hero-bg-image-elite.jpg", width: 1920, height: 1280, alt: siteConfig.name }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.name} | Massage & Sauna in SE Calgary`,
    description: siteConfig.description,
    images: ["/images/hero-bg-image-elite.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-CA"
      id="top"
      data-scroll-behavior="smooth"
      className={`${bricolage.variable} ${inter.variable} h-full scroll-pt-24 antialiased`}
    >
      <body className="flex min-h-full flex-col bg-cream font-sans text-ink">{children}</body>
    </html>
  );
}
