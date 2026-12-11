import { siteConfig } from "@/lib/site-config";
import { services } from "@/lib/services";

export function GET() {
  const body = [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.description}`,
    "",
    `Address: ${siteConfig.address.full}`,
    `Phone: ${siteConfig.contact.phoneDisplay}`,
    `Email: ${siteConfig.contact.email}`,
    "",
    "## Services",
    ...services.map((service) => `- ${service.name}: ${service.summary}`),
    "",
    "## Features",
    "- On-site sauna available alongside massage treatments.",
    "- Male and female therapists.",
    "",
    "## Pages",
    "- / (home)",
    "- /about",
    "- /services",
    "- /contact",
    "",
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
