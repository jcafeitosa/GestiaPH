# Bun 1.4.5 (glibc x64) on Ubuntu 24.04, built from the official release zip.
# The build context (ctx/bun) is extracted by .github/workflows/image-mirror.yml after its SHA-256 check.
ARG BASE=public.ecr.aws/ubuntu/ubuntu@sha256:b95915f6d5c4980d07be5ed2f7daf886a6b4888096d408e5bd50b098f4038e60
FROM ${BASE}
COPY ctx/bun /usr/local/bin/bun
RUN chmod 0755 /usr/local/bin/bun && /usr/local/bin/bun --version
CMD ["bun"]
