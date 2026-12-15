import type { ReactNode } from "react";
import { GoogleTagManager } from "@next/third-parties/google";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

const gtmId = process.env.NEXT_PUBLIC_GTM_ID;

export default function WebsiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {gtmId ? <GoogleTagManager gtmId={gtmId} /> : null}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-full focus:bg-white focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-ink"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
