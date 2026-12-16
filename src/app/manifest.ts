import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Side by Side Booth",
    short_name: "Side by Side",
    description: "A little photo booth, wherever you are. Make, download and print photo strips together or from miles apart.",
    id: "/",
    start_url: "/booth?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#1c1c1c",
    theme_color: "#ffffff",
    categories: ["photo", "entertainment", "lifestyle"],
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Open the booth", url: "/booth", description: "Start a new strip" },
      { name: "Pose ideas", url: "/poses" },
    ],
  };
}
