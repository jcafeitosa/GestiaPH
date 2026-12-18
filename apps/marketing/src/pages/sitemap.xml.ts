import type { APIRoute } from "astro";
import { clusters } from "../content/clusters";

const paths = ["/", ...clusters.map((cluster) => `/${cluster.slug}`), "/privacidad", "/terminos"];

export const GET: APIRoute = ({ site }) => {
  const origin = (site ?? new URL("http://localhost")).origin;
  const urls = paths.map((p) => `  <url><loc>${origin}${p}</loc></url>`).join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
