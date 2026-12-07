import { createHealthBody } from "./health.ts";

const port = Number(process.env.PORT ?? 3000);

const server = Bun.serve({
  port,
  hostname: "0.0.0.0",
  fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/health") {
      return Response.json(createHealthBody());
    }
    if (url.pathname === "/" || url.pathname === "/v1") {
      return Response.json({
        name: "GestiaPH API",
        docs: "/health",
      });
    }
    return new Response("Not Found", { status: 404 });
  },
});

console.log(`gestiaph-api listening on ${server.hostname}:${server.port}`);