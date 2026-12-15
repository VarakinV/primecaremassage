import type { Metadata } from "next";

import { LegalDocument } from "@/components/legal/legal-document";
import { Container } from "@/components/ui/container";
import { termsAndConditionsContent } from "@/content/terms-and-conditions";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "The terms and conditions for using PrimeCare Massage Therapy's website, booking system, and services.",
  alternates: { canonical: "/terms-and-conditions" },
};

export default function TermsAndConditionsPage() {
  return (
    <Container className="pt-28 pb-16 sm:pt-32">
      <article className="mx-auto max-w-3xl rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-10">
        <LegalDocument content={termsAndConditionsContent} />
      </article>
    </Container>
  );
}
