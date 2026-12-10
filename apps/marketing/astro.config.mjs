import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

const site = process.env.PUBLIC_SITE_URL?.trim();
if (!site) throw new Error("PUBLIC_SITE_URL is required");

export default defineConfig({
  output: "static",
  site,
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});
