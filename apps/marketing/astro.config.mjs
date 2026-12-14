import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

const site = process.env.PUBLIC_SITE_URL?.trim();
if (!site) throw new Error("PUBLIC_SITE_URL is required");
if (process.env.PUBLIC_ENVIRONMENT === "production") {
  let parsed;
  try {
    parsed = new URL(site);
  } catch {
    throw new Error("PUBLIC_SITE_URL is not a valid URL");
  }
  if (parsed.protocol !== "https:") throw new Error("PUBLIC_SITE_URL must use https in production");
  if (!parsed.hostname) throw new Error("PUBLIC_SITE_URL must include a host");
}

export default defineConfig({
  output: "static",
  site,
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});
