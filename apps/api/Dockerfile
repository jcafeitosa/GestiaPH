FROM oven/bun:1.4.5-alpine
WORKDIR /repo

# Root workspace manifests and the single bun.lock, so the image installs exactly the locked API dependencies.
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/marketing/package.json apps/marketing/
COPY packages/contracts/package.json packages/contracts/
COPY packages/openbot-plugin/package.json packages/openbot-plugin/
# --ignore-scripts: skip the root postinstall (Graphify bootstrap), not needed at runtime.
RUN bun install --frozen-lockfile --ignore-scripts --production

# @gestiaph/contracts is a file: dependency resolved at runtime, so its sources ship with the API.
COPY packages/contracts packages/contracts

WORKDIR /repo/apps/api
COPY apps/api/src ./src
# Migrations are read relative to the working directory (db/migrations), used by the migrate service.
COPY apps/api/db ./db

ENV NODE_ENV=production
ENV PORT=3000

USER bun
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --retries=3 --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/health >/dev/null || exit 1

CMD ["bun", "src/index.ts"]
