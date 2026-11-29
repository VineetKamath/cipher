import type { MetadataRoute } from "next";
import { SITE } from "@/lib/config";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/vault", "/agents", "/lore", "/proof", "/treasury", "/rules", "/terms", "/disclaimer", "/brand"].map((p) => ({ url: SITE.url + p, changeFrequency: p === "" || p === "/vault" ? "hourly" : "weekly" }));
}
