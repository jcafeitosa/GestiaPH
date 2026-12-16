FROM ghcr.io/jcafeitosa/gestiaph-mirror/bun:1.4.5-alpine@sha256:2d7c62af3cd2c577355c523fd972c21e4af540199f7b7cea0c9b1afe9649bed4 AS build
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
FROM public.ecr.aws/nginx/nginx-unprivileged@sha256:4d4a6da0f8f556d28219a23cf9560936a6c340575989adb5446e56847bf74829
# The unprivileged image defaults to UID 101; apk needs root at build time only. Runtime drops back to 101 below.
# Pinned apk upgrades carry the security fixes Trivy flags in the pinned base digest (nginx 1.30.6-r1;
# no nginx-unprivileged 1.30.7-alpine tag is published). Library versions verified in the official
# Alpine v3.24 index; nginx and its modules come from nginx.org's Alpine repo below, the same source
# the base image installs them from. nginx.org's signing key is already in /etc/apk/keys in that base
# (upstream alpine-slim installs it there), so -X needs no key import.
# TEMPORARY: these exact pins (=x-rN) must go once a base digest ships the fixed packages; they break
# when Alpine replaces a revision.
USER root
RUN apk add --no-cache --upgrade busybox=1.37.0-r32 busybox-binsh=1.37.0-r32 ssl_client=1.37.0-r32 brotli-libs=1.2.1-r0 curl=8.23.0-r0 libcurl=8.23.0-r0 libexpat=2.11.0-r0 libxml2=2.13.9-r5 libxslt=1.1.43-r4 musl=1.2.6-r3 musl-utils=1.2.6-r3 zlib=1.4-r0
RUN apk add --no-cache --upgrade -X https://nginx.org/packages/alpine/v3.24/main nginx=1.30.9-r1 nginx-module-xslt=1.30.9-r1 nginx-module-geoip=1.30.9-r1 nginx-module-image-filter=1.30.9-r1 nginx-module-njs=1.30.9.1.0.2-r1
# The image entrypoint renders templates into conf.d; only LIVEKIT_CSP_* is substituted, so nginx $variables stay intact.
COPY apps/web/nginx/templates/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
COPY apps/web/public/health /usr/share/nginx/html/health
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health >/dev/null || exit 1
