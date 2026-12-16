# syntax=docker/dockerfile:1
ARG BASE=pinned-base

FROM public.ecr.aws/ubuntu/ubuntu@sha256:b95915f6d5c4980d07be5ed2f7daf886a6b4888096d408e5bd50b098f4038e60 AS pinned-base

FROM ${BASE} AS release
ARG APPIMAGE
COPY ${APPIMAGE} /tmp/GestiaPH.AppImage
WORKDIR /tmp
RUN chmod 0700 GestiaPH.AppImage \
  && ./GestiaPH.AppImage --appimage-extract >/dev/null \
  && chmod -R u+rwX,go=rX squashfs-root \
  && test -x squashfs-root/resources/hosting/gestiaph-container

FROM ${BASE}
ARG DEBIAN_FRONTEND=noninteractive
COPY --from=release /tmp/squashfs-root/resources/hosting/packages.txt /tmp/squashfs-root/resources/hosting/optional-packages.txt /tmp/
RUN apt-get update \
  && apt-get upgrade --yes \
  && sed -e '/^#/d' -e '/^$/d' -e '/^apparmor$/d' /tmp/packages.txt /tmp/optional-packages.txt \
    | xargs apt-get install --yes --no-install-recommends \
      fonts-noto-cjk git less openssh-client procps ripgrep tini unzip xz-utils \
  && rm -rf /var/lib/apt/lists/* /tmp/packages.txt /tmp/optional-packages.txt
RUN userdel --remove ubuntu \
  && useradd --uid 1000 --user-group --home-dir /data --create-home --shell /bin/bash gestiaph \
  && install -d -o gestiaph -g gestiaph -m 0700 /run/gestiaph
RUN install -d -m 0755 /var/lib/gestiaph-update/requests /var/lib/gestiaph-update/status
COPY --from=release /tmp/squashfs-root /opt/GestiaPH/app
RUN install -d -m 0755 /opt/GestiaPH/hosted \
  && printf 'container\n' >/opt/GestiaPH/hosted/mode \
  && ln -s /opt/GestiaPH/app/resources/hosting/gestiaph /usr/local/bin/gestiaph

ARG VERSION=unknown
ARG REVISION=unknown
LABEL org.opencontainers.image.title=GestiaPH \
  org.opencontainers.image.source=https://github.com/nightly-labs/openbot \
  org.opencontainers.image.licenses=PolyForm-Noncommercial-1.0.0 \
  org.opencontainers.image.version=${VERSION} \
  org.opencontainers.image.revision=${REVISION}
ENV LANG=C.UTF-8 XDG_RUNTIME_DIR=/run/gestiaph
ENV PATH=${PATH}:/data/.local/bin
USER gestiaph
WORKDIR /data
VOLUME /data
STOPSIGNAL SIGTERM
ENTRYPOINT ["/usr/bin/tini", "--", "/opt/GestiaPH/app/resources/hosting/gestiaph-container"]
