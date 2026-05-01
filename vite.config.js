import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    sourcemap: false,
  },
  server: {
    // Local dev proxy — routes /api/claude to the Netlify function running locally
    proxy: {
      "/api/claude": {
        target: "http://localhost:9999/.netlify/functions",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/claude/, "/claude"),
      },
    },
  },
});
