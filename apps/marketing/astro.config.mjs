import { fileURLToPath } from "node:url";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

for (const name of ["PUBLIC_SITE_URL", "PUBLIC_APP_URL", "PUBLIC_API_URL"]) {
  if (!process.env[name]?.trim()) throw new Error(`${name} is required`);
}

export default defineConfig({
  output: "static",
  site: process.env.PUBLIC_SITE_URL.trim(),
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
  },
});
