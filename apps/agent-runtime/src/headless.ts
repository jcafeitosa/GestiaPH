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

  // Register one handler per signal and remove it when the server closes, so repeated
  // calls (for example in tests) do not accumulate listeners.
  const onSignal = () => {
    server.close(() => process.exit(0));
  };
  const signals = ["SIGINT", "SIGTERM"] as const;
  for (const signal of signals) process.on(signal, onSignal);
  server.on("close", () => {
    for (const signal of signals) process.off(signal, onSignal);
  });

  return server;
}

if (import.meta.main) startHeadlessService();
