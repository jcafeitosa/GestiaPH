# SeaweedFS 4.58 on Ubuntu 24.04, built from the official linux_amd64 release tarball.
# The tarball SHA-256 is checked here and in the mirror workflow before the build.
ARG BASE=public.ecr.aws/ubuntu/ubuntu@sha256:b95915f6d5c4980d07be5ed2f7daf886a6b4888096d408e5bd50b098f4038e60
FROM ${BASE}
ARG SEAWEEDFS_SHA256=3cb3b788cd8fee3405599af32ac06a47f19d9087b4beed57239befe765f2b7d7
COPY seaweedfs.tar.gz /tmp/seaweedfs.tar.gz
RUN echo "${SEAWEEDFS_SHA256}  /tmp/seaweedfs.tar.gz" | sha256sum -c - \
 && mkdir -p /tmp/sw && tar -xzf /tmp/seaweedfs.tar.gz -C /tmp/sw \
 && install -m 0755 "$(find /tmp/sw -type f -name weed | head -n 1)" /usr/bin/weed \
 && rm -rf /tmp/sw /tmp/seaweedfs.tar.gz \
 && /usr/bin/weed version
ENTRYPOINT ["/usr/bin/weed"]
