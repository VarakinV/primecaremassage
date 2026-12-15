import type { Metadata } from "next";

import { LegalDocument } from "@/components/legal/legal-document";
import { Container } from "@/components/ui/container";
import { privacyPolicyContent } from "@/content/privacy-policy";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How PrimeCare Massage Therapy collects, uses, stores, and protects personal information.",
  alternates: { canonical: "/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  return (
    <Container className="pt-28 pb-16 sm:pt-32">
      <article className="mx-auto max-w-3xl rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-10">
        <LegalDocument content={privacyPolicyContent} />
      </article>
    </Container>
  );
}
