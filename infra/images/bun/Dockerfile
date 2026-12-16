# Bun 1.4.5 (musl x64) on Alpine, built from the official release zip. The apps' Dockerfiles rely on Alpine (apk),
# so this base must stay Alpine. libstdc++ is required by the bun binary and is installed here at build time.
# The build context (ctx/bun) is extracted by .github/workflows/image-mirror.yml after its SHA-256 check.
ARG BASE=public.ecr.aws/docker/library/alpine@sha256:469c9ea410b9215eaee7976ba6c0639039b444be8e5d638f7abbada189971eb2
FROM ${BASE}
RUN apk add --no-cache libstdc++ libgcc ca-certificates
COPY ctx/bun /usr/local/bin/bun
RUN chmod 0755 /usr/local/bin/bun && /usr/local/bin/bun --version
CMD ["bun"]
