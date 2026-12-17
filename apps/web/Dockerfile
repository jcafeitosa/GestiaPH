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
# tag is published). nginx and nginx-module-njs are the base image's own packages (nginx 1.30.9-r1, nginx-module-njs
# 1.30.9.1.0.2-r1). The Alpine repository has no nginx-module-njs (it has nginx-mod-http-js and an older nginx 1.30.9-r0), so
# `apk add --upgrade nginx` does not replace the base's build. Packages are not pinned to a revision: Alpine replaces
# revisions, and an exact pin breaks the build (it did in CI on 2026-12-16). The base image digest is the pin.
USER root
RUN apk add --no-cache --upgrade busybox busybox-binsh ssl_client brotli-libs curl libcurl libexpat libxml2 libxslt musl musl-utils zlib
RUN apk add --no-cache --upgrade nginx \
 && apk info -e nginx-module-njs >/dev/null
# The image entrypoint renders templates into conf.d; only LIVEKIT_CSP_* is substituted, so nginx $variables stay intact.
COPY apps/web/nginx/templates/default.conf.template /etc/nginx/templates/default.conf.template
# Rate-limit key for the anonymous zone (IPv6 per /64), computed by njs. The njs module is a dynamic module (the .so is
# owned by nginx-module-njs), so it is loaded in the main context, before http { }; the stock nginx.conf does not load it.
COPY apps/web/nginx/js/anon-key.js /etc/nginx/js/anon-key.js
RUN sed -i '1i load_module /usr/lib/nginx/modules/ngx_http_js_module.so;' /etc/nginx/nginx.conf \
 && head -1 /etc/nginx/nginx.conf
# Build-time gate for the njs path: the module loads and anon-key.js compiles under this nginx. A version mismatch
# between nginx and the module fails the image build here, not at runtime.
RUN printf '%s\n' 'load_module /usr/lib/nginx/modules/ngx_http_js_module.so;' 'events {}' \
      'http { js_import anon from /etc/nginx/js/anon-key.js; server { listen 8080; } }' > /tmp/njs-check.conf \
 && nginx -t -c /tmp/njs-check.conf \
 && rm -f /tmp/njs-check.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
COPY apps/web/public/health /usr/share/nginx/html/health
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health >/dev/null || exit 1
