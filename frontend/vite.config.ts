import path from "path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      "/api": {
        target: "http://backend:8000",
        changeOrigin: true,
      },
      "^/(sitemap.*\\.xml|news-sitemap\\.xml|rss\\.xml|rss/.+\\.xml|robots\\.txt|share/.+|uploads/.+)$": {
        target: "http://backend:8000",
        changeOrigin: true,
      },
    },
  },
});
