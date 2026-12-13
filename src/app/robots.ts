import type { MetadataRoute } from "next";

const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Private links, account pages and the API never belong in search results.
        disallow: ["/api/", "/admin", "/s/", "/c/", "/me", "/album", "/my-data", "/notifications", "/gallery/mine", "/pro/success", "/offline"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
