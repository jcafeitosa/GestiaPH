FROM ghcr.io/jcafeitosa/gestiaph-mirror/bun:1.4.5-alpine@sha256:0326a329db2c2dd40bd572f7a4c1764c1a18cb013b589d6511c08aec0b357741 AS build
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
# Pinned apk upgrades carry the security fixes Trivy flags in the pinned base digest (no nginx-unprivileged 1.30.7-alpine
# tag is published). The web nginx config uses no optional modules, so nothing is installed from nginx.org: the nginx
# package comes from the base image's own Alpine repositories. Packages are not pinned to a revision: Alpine replaces
# revisions, and an exact pin breaks the build (it did in CI on 2026-12-16). The base image digest is the pin.
USER root
RUN apk add --no-cache --upgrade busybox busybox-binsh ssl_client brotli-libs curl libcurl libexpat libxml2 libxslt musl musl-utils zlib
RUN apk add --no-cache --upgrade nginx
# The image entrypoint renders templates into conf.d; only LIVEKIT_CSP_* is substituted, so nginx $variables stay intact.
COPY apps/web/nginx/templates/default.conf.template /etc/nginx/templates/default.conf.template
# Rate-limit key for the anonymous zone (IPv6 per /64), computed by njs. The njs module ships with the nginx package as a
# dynamic module and must be loaded in the main context, before http { }; the stock nginx.conf does not load it.
COPY apps/web/nginx/js/anon-key.js /etc/nginx/js/anon-key.js
RUN sed -i '1i load_module /usr/lib/nginx/modules/ngx_http_js_module.so;' /etc/nginx/nginx.conf \
 && head -1 /etc/nginx/nginx.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
COPY apps/web/public/health /usr/share/nginx/html/health
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health >/dev/null || exit 1
