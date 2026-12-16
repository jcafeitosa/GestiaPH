FROM ghcr.io/jcafeitosa/gestiaph-mirror/bun:1.4.5-alpine@sha256:2d7c62af3cd2c577355c523fd972c21e4af540199f7b7cea0c9b1afe9649bed4
RUN apk upgrade --no-cache && \
    apk add --no-cache --upgrade \
    busybox=1.37.0-r32 \
    busybox-binsh=1.37.0-r32 \
    ssl_client=1.37.0-r32 \
    brotli-libs \
    curl \
    libcurl \
    libexpat \
    libxml2 \
    libxslt \
    musl-utils \
    zlib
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
ENV PORT=3000

USER bun
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --retries=3 --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/health >/dev/null || exit 1

CMD ["bun", "src/index.ts"]
