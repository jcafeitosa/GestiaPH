import { createServer } from "node:http";
import { createGestiaPHLogger } from "../upstream/packages/logging/src/index";

const logger = createGestiaPHLogger("agent-runtime");
export function startHeadlessService(port = Number(process.env.PORT ?? 3100), host = process.env.HOST ?? "0.0.0.0") {
  const server = createServer((request, response) => {
    if (request.url === "/health") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ status: "ok", runtime: "headless" }));
      return;
    }

    if (request.url?.startsWith("/browser")) {
      response.writeHead(503, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: "browser unavailable in headless build" }));
      return;
    }

    response.writeHead(404, { "content-type": "application/json" });
    response.end(JSON.stringify({ error: "not found" }));
  });

  server.listen(port, host, () => {
    logger.info(`Headless service started on ${host}:${port}`);
  });

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
      server.close(() => process.exit(0));
    });
  }

  return server;
}

if (import.meta.main) startHeadlessService();
