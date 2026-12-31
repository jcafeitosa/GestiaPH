FROM ghcr.io/jcafeitosa/gestiaph-mirror/bun:1.4.5-alpine@sha256:0326a329db2c2dd40bd572f7a4c1764c1a18cb013b589d6511c08aec0b357741
RUN apk upgrade --no-cache && \
    apk add --no-cache --upgrade \
    ssl_client \
    brotli-libs \
    curl \
    libcurl \
    libexpat \
    libxml2 \
    libxslt \
    musl-utils \
    zlib && \
    addgroup -S -g 10001 gestiaph && adduser -S -D -H -u 10001 -G gestiaph gestiaph
WORKDIR /repo

# Root workspace manifests and the single bun.lock, so the image installs exactly the locked API dependencies.
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/
COPY packages/contracts/package.json packages/contracts/
COPY packages/contracts packages/contracts
# --ignore-scripts: skip the root postinstall (Graphify bootstrap), not needed at runtime.
RUN bun install --frozen-lockfile --ignore-scripts --production
# Keep build-only compiler binaries out of the API runtime image.
RUN rm -rf node_modules/.bun/typescript@* node_modules/.bun/@typescript+typescript-* node_modules/typescript node_modules/@typescript node_modules/.bun/@esbuild+* node_modules/@esbuild

WORKDIR /repo/apps/api
COPY apps/api/src ./src
# Migrations are read relative to the working directory (db/migrations), used by the migrate service.
COPY apps/api/db ./db

ENV APP_ENV=production
# B-29: Elysia's Bun adapter reads NODE_ENV; production turns off its development error pages.
ENV NODE_ENV=production
ENV PORT=3000
# B-47: the transpiler cache writes to disk; the image filesystem is read-only in practice, so disable it.
ENV BUN_RUNTIME_TRANSPILER_CACHE_PATH=0

# The mirror base is plain Alpine with the bun binary and no `bun` user, so the USER line names an account created above.
USER 10001:10001
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --retries=3 --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/health >/dev/null || exit 1

# B-44: --no-env-file keeps a .env that might land in the image from overriding the orchestrator environment.
CMD ["bun", "--no-env-file", "src/index.ts"]
