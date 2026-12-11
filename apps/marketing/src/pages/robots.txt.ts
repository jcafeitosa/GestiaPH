import type { APIRoute } from "astro";

const production = import.meta.env.PUBLIC_ENVIRONMENT === "production";

export const GET: APIRoute = ({ site }) => {
  const origin = (site ?? new URL("http://localhost")).origin;
  const body = production
    ? `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
