# Headless agent runtime.
# Base image is pinned by digest. Dependencies come from the verified runtime
# closure (closure.lock.json + bun.lock), passed as the named build context
# `runtime-closure`. Nothing runs `bun install`, so no lifecycle scripts run.

FROM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS deps
WORKDIR /app
COPY apps/agent-runtime/bun.lock apps/agent-runtime/closure.lock.json apps/agent-runtime/closure-install.ts ./
COPY --from=runtime-closure effect.tgz emoji-regex.tgz ts-log.tgz /closure/
RUN bun closure-install.ts /closure && rm -rf /closure

FROM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS runtime
RUN apk upgrade --no-cache && \
    apk add --no-cache --upgrade \
    brotli-libs \
    curl \
    libcurl \
    libexpat \
    libxml2 \
    libxslt \
    musl-utils \
    zlib && \
    addgroup -S -g 10001 gestiaph && adduser -S -D -H -u 10001 -G gestiaph gestiaph

WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY apps/agent-runtime/package.json ./
COPY apps/agent-runtime/src/headless.ts ./src/headless.ts
COPY apps/agent-runtime/upstream/src/backend ./upstream/src/backend
COPY apps/agent-runtime/upstream/packages/contracts ./upstream/packages/contracts
COPY apps/agent-runtime/upstream/packages/i18n ./upstream/packages/i18n
COPY apps/agent-runtime/upstream/packages/logging ./upstream/packages/logging
COPY apps/agent-runtime/upstream/packages/team-client ./upstream/packages/team-client

# Workspace links resolved by the backend's imports; targets are copied above.
RUN mkdir -p node_modules/@gestiaph \
 && ln -s ../../upstream/packages/contracts node_modules/@gestiaph/contracts \
 && ln -s ../../upstream/packages/i18n node_modules/@gestiaph/i18n \
 && ln -s ../../upstream/packages/logging node_modules/@gestiaph/logging \
 && ln -s ../../upstream/packages/team-client node_modules/@gestiaph/team-client

RUN mkdir -p /app/data && chown 10001:10001 /app/data

ENV HOST=0.0.0.0
ENV PORT=3100
ENV GESTIAPH_DATA_DIR=/app/data
EXPOSE 3100

USER 10001:10001
CMD ["bun", "src/headless.ts"]
