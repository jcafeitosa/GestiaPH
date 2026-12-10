FROM oven/bun:1.4.5-alpine AS build
WORKDIR /repo
# The Astro config requires the public site origin at build time (canonical URLs).
ARG PUBLIC_SITE_URL=http://localhost:4321
ARG PUBLIC_APP_URL=http://localhost:8080
ARG PUBLIC_API_URL=
ENV PUBLIC_SITE_URL=${PUBLIC_SITE_URL}
ENV PUBLIC_APP_URL=${PUBLIC_APP_URL}
ENV PUBLIC_API_URL=${PUBLIC_API_URL}

# Workspace manifests first, so the dependency layer caches independently of sources.
COPY package.json bun.lock ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY apps/marketing/package.json apps/marketing/
COPY packages/contracts/package.json packages/contracts/
COPY packages/openbot-plugin/package.json packages/openbot-plugin/
# --ignore-scripts: the root postinstall runs the Graphify bootstrap, not needed to build the static site.
RUN bun install --frozen-lockfile --ignore-scripts

COPY apps/marketing apps/marketing
RUN bun run --cwd apps/marketing build

FROM nginx:1.30-alpine
COPY apps/marketing/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/marketing/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
