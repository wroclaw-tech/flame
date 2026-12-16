import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FLAME – przydział zajęć",
    short_name: "FLAME",
    description: "Przydział zajęć dydaktycznych na wydziale",
    lang: "pl",
    start_url: "/pulpit",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#d4380d",
    icons: [
      { src: "/ikony/192.png", sizes: "192x192", type: "image/png" },
      { src: "/ikony/512.png", sizes: "512x512", type: "image/png" },
      { src: "/ikony/maskowalna.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
