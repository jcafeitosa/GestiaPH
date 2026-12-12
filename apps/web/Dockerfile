FROM oven/bun:1.4.5-alpine AS build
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

FROM nginx:1.30-alpine
RUN apk add --no-cache --upgrade busybox=1.37.0-r32 busybox-binsh=1.37.0-r32 ssl_client=1.37.0-r32
# An empty default keeps connect-src 'self' and prevents "unknown livekit_csp_connect variable" when unset in production.
ENV LIVEKIT_CSP_CONNECT=""
# The image entrypoint renders templates into conf.d; only environment variables matching its filter are substituted.
COPY apps/web/nginx/templates/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
COPY apps/web/public/health /usr/share/nginx/html/health
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1/health >/dev/null || exit 1
