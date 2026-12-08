import { createApp } from "./app.ts";

const port = Number(process.env.PORT ?? 3000);

const app = createApp();

app.listen({ port, hostname: "0.0.0.0" });

console.log(`gestiaph-api listening on 0.0.0.0:${port}`);