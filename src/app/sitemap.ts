import type { MetadataRoute } from "next";
import { GUIDES } from "@/content/guides";

const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: "daily" | "weekly" | "monthly" | "yearly") => ({
    url: `${base}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  });
  return [
    page("/", 1, "weekly"),
    page("/booth", 0.9, "monthly"),
    ...GUIDES.map((g) => page(`/${g.slug}`, 0.9, "monthly")),
    page("/poses", 0.7, "monthly"),
    page("/gallery", 0.6, "daily"),
    page("/pro", 0.6, "monthly"),
    page("/privacy", 0.3, "yearly"),
    page("/terms", 0.2, "yearly"),
  ];
}
