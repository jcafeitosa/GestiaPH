FROM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS build
WORKDIR /repo

# Workspace manifests first, so the dependency layer caches independently of sources.
COPY package.json bun.lock ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY apps/marketing/package.json apps/marketing/
COPY packages/contracts/package.json packages/contracts/
COPY packages/openbot-plugin/package.json packages/openbot-plugin/
# --ignore-scripts: the root postinstall runs the Graphify bootstrap (Python + vendor), not needed to build the web app.
RUN bun install --frozen-lockfile --ignore-scripts

COPY packages/contracts packages/contracts
COPY apps/web apps/web
RUN bun run --cwd apps/web build

# Unprivileged nginx (#453): runs as UID 101 and listens on 8080, pinned by digest (index resolved 2026-12-14).
FROM nginxinc/nginx-unprivileged:1.30-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
# The unprivileged image defaults to UID 101; apk needs root at build time only. Runtime drops back to 101 below.
# Pinned apk upgrades carry the security fixes Trivy flags in the pinned base digest (nginx 1.30.6-r1;
# no nginx-unprivileged 1.30.7-alpine tag is published). Library versions verified in the official
# Alpine v3.24 index; nginx and its modules come from nginx.org's Alpine repo below, the same source
# the base image installs them from. nginx.org's signing key is already in /etc/apk/keys in that base
# (upstream alpine-slim installs it there), so -X needs no key import.
# Alpine library packages are unpinned: --upgrade takes the current revision in the v3.24 index. Exact
# =x-rN pins broke the build when Alpine replaced a revision (CI run 49870698024, "breaks: world[ssl_client=1.37.0-r32]").
# nginx and its modules stay pinned to nginx.org's build.
USER root
RUN apk add --no-cache --upgrade busybox busybox-binsh ssl_client brotli-libs curl libcurl libexpat libxml2 libxslt musl musl-utils zlib
RUN apk add --no-cache --upgrade -X https://nginx.org/packages/alpine/v3.24/main nginx=1.30.9-r1 nginx-module-xslt=1.30.9-r1 nginx-module-geoip=1.30.9-r1 nginx-module-image-filter=1.30.9-r1 nginx-module-njs=1.30.9.1.0.2-r1
# The image entrypoint renders templates into conf.d; only LIVEKIT_CSP_* is substituted, so nginx $variables stay intact.
COPY apps/web/nginx/templates/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
COPY apps/web/public/health /usr/share/nginx/html/health
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health >/dev/null || exit 1
