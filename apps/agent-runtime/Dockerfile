FROM oven/bun:1.4.5-alpine

WORKDIR /app
# Build context is apps/agent-runtime (compose.yaml). Copy only what install and start need;
# the 127 MB vendored fork stays out of the image except its workspace manifests and logging sources.
COPY package.json bun.lock ./
COPY upstream/package.json ./upstream/
COPY upstream/packages/brand/package.json ./upstream/packages/brand/
COPY upstream/packages/charts/package.json ./upstream/packages/charts/
COPY upstream/packages/contracts/package.json ./upstream/packages/contracts/
COPY upstream/packages/i18n/package.json ./upstream/packages/i18n/
COPY upstream/packages/logging/package.json ./upstream/packages/logging/
COPY upstream/packages/team-client/package.json ./upstream/packages/team-client/
COPY upstream/packages/telemetry/package.json ./upstream/packages/telemetry/
COPY upstream/packages/ui/package.json ./upstream/packages/ui/
COPY upstream/packages/user-errors/package.json ./upstream/packages/user-errors/
COPY upstream/packages/whatsapp/package.json ./upstream/packages/whatsapp/
COPY upstream/packages/logging/src ./upstream/packages/logging/src
COPY src ./src
COPY adapters ./adapters
# --ignore-scripts: the fork root's prepare/postinstall (Electron, git hooks) need upstream/scripts, which is not copied and not needed here.
RUN bun install --frozen-lockfile --ignore-scripts

ENV HOST=0.0.0.0
ENV PORT=3100
EXPOSE 3100

CMD ["bun", "run", "start"]
