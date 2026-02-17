import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/icon-192.png", "icons/icon-512.png"],
      manifest: {
        name: "Календарь для двоих",
        short_name: "Календарь",
        start_url: "/",
        display: "standalone",
        background_color: "#F6F7FB",
        theme_color: "#4E7D6A",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }
        ]
      }
    })
  ],
  define: {
    __API_BASE__: JSON.stringify(process.env.VITE_API_BASE || "")
  }
});
