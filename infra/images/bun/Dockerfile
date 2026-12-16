# Bun 1.4.5 (musl x64) on Alpine, built from the official release zip. The apps' Dockerfiles rely on Alpine (apk),
# so this base must stay Alpine. The zip is checked against its SHA-256 here, in addition to the mirror workflow.
# libstdc++ is required by the bun binary and is installed at build time.
ARG BASE=public.ecr.aws/docker/library/alpine@sha256:469c9ea410b9215eaee7976ba6c0639039b444be8e5d638f7abbada189971eb2
ARG BUN_ZIP_SHA256=9b6bdba1fa0914b6adfe48e4438212e2c106d9199b77ba642a9b8a3968a49a59
FROM ${BASE}
ARG BUN_ZIP_SHA256
RUN apk add --no-cache libstdc++ libgcc ca-certificates unzip
COPY ctx/bun.zip /tmp/bun.zip
RUN echo "${BUN_ZIP_SHA256}  /tmp/bun.zip" | sha256sum -c - \
 && unzip -j -o /tmp/bun.zip '*/bun' -d /usr/local/bin \
 && rm -f /tmp/bun.zip \
 && chmod 0755 /usr/local/bin/bun \
 && /usr/local/bin/bun --version
CMD ["bun"]
