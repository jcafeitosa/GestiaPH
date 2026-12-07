FROM oven/bun:1.2-alpine AS base
WORKDIR /app

COPY apps/api/package.json ./package.json
COPY apps/api/src ./src

ENV NODE_ENV=production
ENV PORT=3000

USER bun
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --retries=3 --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/health >/dev/null || exit 1

CMD ["bun", "src/index.ts"]