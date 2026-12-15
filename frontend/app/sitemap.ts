import type { MetadataRoute } from "next";
import { serverApi } from "@/lib/api";

const BASE = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: BASE, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${BASE}/celebrities`, lastModified: new Date(), changeFrequency: "daily", priority: 0.8 },
  ];

  const slugs: string[] = [];
  let page = 1;
  for (; page <= 20; page++) {
    const data = await serverApi<{ items: { slug: string }[]; pages: number }>(`/celebrities?page=${page}`, 3600);
    if (!data?.items?.length) break;
    slugs.push(...data.items.map((item) => item.slug));
    if (page >= data.pages) break;
  }

  return [
    ...staticRoutes,
    ...slugs.map((slug) => ({
      url: `${BASE}/celebrities/${slug}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
