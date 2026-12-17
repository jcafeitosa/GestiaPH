FROM ghcr.io/jcafeitosa/gestiaph-mirror/bun:1.4.5-alpine@sha256:0326a329db2c2dd40bd572f7a4c1764c1a18cb013b589d6511c08aec0b357741 AS build
WORKDIR /repo
# The public site origin and app origin are required at build time for production (canonical URLs,
# sitemap, portal links). No localhost defaults here: a production build without them fails below.
ARG PUBLIC_SITE_URL=
ARG PUBLIC_APP_URL=
ARG PUBLIC_API_URL=
# `production` enables indexing; anything else serves noindex headers and a Disallow-all robots.txt.
ARG PUBLIC_ENVIRONMENT=development
# Self-hosted analytics (Umami). Both empty = no tracker and no extra CSP origin.
ARG PUBLIC_ANALYTICS_URL=
ARG PUBLIC_ANALYTICS_WEBSITE_ID=
ENV PUBLIC_SITE_URL=${PUBLIC_SITE_URL}
ENV PUBLIC_APP_URL=${PUBLIC_APP_URL}
ENV PUBLIC_API_URL=${PUBLIC_API_URL}
ENV PUBLIC_ENVIRONMENT=${PUBLIC_ENVIRONMENT}
ENV PUBLIC_ANALYTICS_URL=${PUBLIC_ANALYTICS_URL}
ENV PUBLIC_ANALYTICS_WEBSITE_ID=${PUBLIC_ANALYTICS_WEBSITE_ID}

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
# Production fails fast when the origins are missing. Other environments fall back to localhost for local builds only.
RUN set -eu; \
    if [ "$PUBLIC_ENVIRONMENT" = "production" ]; then \
      for v in PUBLIC_SITE_URL PUBLIC_APP_URL; do \
        eval "val=\${$v:-}"; \
        if [ -z "$val" ]; then echo "$v is required when PUBLIC_ENVIRONMENT=production" >&2; exit 1; fi; \
      done; \
    else \
      export PUBLIC_SITE_URL="${PUBLIC_SITE_URL:-http://localhost:4321}"; \
      export PUBLIC_APP_URL="${PUBLIC_APP_URL:-http://localhost:8080}"; \
    fi; \
    bun run --cwd apps/marketing build

# Hash the exact inline script and style text emitted by Astro before generating the response header.
RUN bun apps/marketing/scripts/generate-csp-hashes.mjs \
    /repo/apps/marketing/dist \
    /repo/apps/marketing/nginx.conf \
    /repo/nginx.csp.conf

# Render the nginx config: the CSP allows exactly the API origin (if any) and, in production only, the analytics origin; and
# non-production builds send X-Robots-Tag: noindex. Values are validated before substitution.
RUN set -eu; \
    api_origin="$(printf '%s' "$PUBLIC_API_URL" | sed -nE 's#^(https?://(\[[0-9A-Fa-f:.]+\]|[A-Za-z0-9.-]+)(:[0-9]+)?)(/.*)?$#\1#p')"; \
    if [ -n "$PUBLIC_API_URL" ] && [ -z "$api_origin" ]; then echo "PUBLIC_API_URL is not a valid http(s) URL" >&2; exit 1; fi; \
    analytics_origin=""; \
    if [ "$PUBLIC_ENVIRONMENT" = "production" ] && [ -n "$PUBLIC_ANALYTICS_URL" ] && [ -n "$PUBLIC_ANALYTICS_WEBSITE_ID" ]; then \
      analytics_origin="$(printf '%s' "$PUBLIC_ANALYTICS_URL" | sed -nE 's#^(https://(\[[0-9A-Fa-f:.]+\]|[A-Za-z0-9.-]+)(:[0-9]+)?)(/.*)?$#\1#p')"; \
      if [ -z "$analytics_origin" ]; then echo "PUBLIC_ANALYTICS_URL must be an https URL" >&2; exit 1; fi; \
    fi; \
    robots=""; [ "$PUBLIC_ENVIRONMENT" = "production" ] || robots='add_header X-Robots-Tag "noindex, nofollow" always;'; \
    sed -e "s#__API_ORIGIN__#${api_origin}#" -e "s#__ROBOTS_HEADER__#${robots}#" -e "s#__ANALYTICS_ORIGIN__#${analytics_origin}#g" \
      /repo/nginx.csp.conf > /repo/nginx.rendered.conf

# Unprivileged nginx: runs as UID 101 and listens on 8080, pinned by digest (index resolved 2026-12-15).
FROM public.ecr.aws/nginx/nginx-unprivileged@sha256:4d4a6da0f8f556d28219a23cf9560936a6c340575989adb5446e56847bf74829
# The unprivileged image defaults to UID 101; apk needs root at build time only. Runtime drops back to 101 below.
USER root
RUN apk upgrade --no-cache && \
    apk add --no-cache --upgrade \
    busybox \
    busybox-binsh \
    ssl_client \
    brotli-libs \
    curl \
    libcurl \
    libexpat \
    libxml2 \
    libxslt \
    musl-utils \
    nginx \
    zlib
COPY --from=build /repo/nginx.rendered.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/marketing/dist /usr/share/nginx/html
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
