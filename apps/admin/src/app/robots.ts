import type { MetadataRoute } from "next";

/** The admin is never crawled. (Every response is also sent X-Robots-Tag: noindex, see next.config.ts.) */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
