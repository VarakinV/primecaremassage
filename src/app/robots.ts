import type { MetadataRoute } from "next";

import { siteConfig } from "@/lib/site-config";

export default function robots(): MetadataRoute.Robots {
  if (process.env.MAINTENANCE_MODE !== "false") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/staff", "/account", "/portal", "/login", "/register", "/forgot-password", "/reset-password", "/verify-email", "/accept-invitation", "/my-profile", "/book"],
    },
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
