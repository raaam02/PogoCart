import type { MetadataRoute } from "next";
import { getBaseUrl } from "@/server/env";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/checkout", "/order", "/login", "/api"] },
    sitemap: `${await getBaseUrl()}/sitemap.xml`,
  };
}
