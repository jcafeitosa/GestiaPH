import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: {
      "/v1": { target: "http://127.0.0.1:3000", changeOrigin: true },
      "/api/auth": { target: "http://127.0.0.1:3000", changeOrigin: true },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("/node_modules/")) return undefined;
          if (/\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return "vendor-react";
          if (/\/node_modules\/@tanstack\/react-query\//.test(id)) return "vendor-query";
          if (/\/node_modules\/(radix-ui|@radix-ui)\//.test(id)) return "vendor-radix";
          if (/\/node_modules\/lucide-react\//.test(id)) return "vendor-icons";
          if (/\/node_modules\/better-auth\//.test(id)) return "vendor-auth";
          return undefined;
        },
      },
    },
  },
});