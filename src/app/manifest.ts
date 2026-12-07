import type { MetadataRoute } from "next";

/** Lets phones install the site as an app (needed for push alerts on iPhone). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nozegando",
    short_name: "Nozegando",
    description: "Tables and VIP areas at Madrid clubs, booked through a chat.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0b0a10",
    theme_color: "#0b0a10",
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
