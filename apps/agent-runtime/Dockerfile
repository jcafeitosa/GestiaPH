FROM oven/bun:1.4.5-alpine

WORKDIR /app
COPY apps/agent-runtime/ ./
RUN bun install --frozen-lockfile

ENV HOST=0.0.0.0
ENV PORT=3100
EXPOSE 3100

CMD ["bun", "run", "start"]
