import type { Metadata } from "next";

import { FeaturedServices } from "@/components/home/featured-services";
import { Hero } from "@/components/home/hero";
import { Intro } from "@/components/home/intro";
import { LocationContact } from "@/components/home/location-contact";
import { SaunaFeature } from "@/components/home/sauna-feature";
import { TherapistIntro } from "@/components/home/therapist-intro";
import { WhyChoose } from "@/components/home/why-choose";
import { siteConfig } from "@/lib/site-config";
import { services } from "@/lib/services";

export const metadata: Metadata = {
  title: {
    absolute: `${siteConfig.name} | Massage Therapy & Sauna in SE Calgary`,
  },
  description: siteConfig.description,
  alternates: { canonical: "/" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "HealthAndBeautyBusiness",
  "@id": `${siteConfig.url}/#clinic`,
  name: siteConfig.name,
  description: siteConfig.description,
  url: siteConfig.url,
  telephone: siteConfig.contact.phoneDisplay,
  email: siteConfig.contact.email,
  image: `${siteConfig.url}/images/hero-bg-image-elite.jpg`,
  logo: `${siteConfig.url}/images/primecare-logo.png`,
  priceRange: "$$",
  address: {
    "@type": "PostalAddress",
    streetAddress: siteConfig.address.street,
    addressLocality: siteConfig.address.city,
    addressRegion: siteConfig.address.region,
    postalCode: siteConfig.address.postalCode,
    addressCountry: siteConfig.address.country,
  },
  amenityFeature: [
    { "@type": "LocationFeatureSpecification", name: "Sauna", value: true },
  ],
  knowsAbout: services.map((service) => service.name),
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Hero />
      <Intro />
      <FeaturedServices />
      <SaunaFeature />
      <WhyChoose />
      <TherapistIntro />
      <LocationContact />
    </>
  );
}
