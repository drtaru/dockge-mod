############################################
# Docker CLI and Buildx
# The Docker CLI and Buildx binaries from Docker's official image.
# This avoids Docker's apt repository and
# the curl, gnupg, and unzip packages that it needed.
#
# Buildx supports stacks with a build section. See docker/openvex.json for the
# linked packages reviewed for this pinned release.
############################################
FROM docker:29.10.2-cli@sha256:cc8dfc3346c62e18fef4a763004e6a4a09edbe23c2796b5a531bc416fea27439 AS docker_cli

############################################
# Base
# Node.js on Debian 13, with Git's runtime libraries and dumb-init. The upgrade applies the
# Debian security updates that are newer than the Node.js image.
#
# git: stacks that are git checkouts (branch badge, Pull & Redeploy).
############################################
FROM node:22.24.0-trixie-slim@sha256:45721e27b64d8e502e2f73c1662ecc4ec1e21da6c750402cbff7b508b4e42298 AS base
# The publish workflow changes this file once per attempt to refresh APT.
RUN --mount=type=bind,source=docker/apt-cache-key,target=/tmp/apt-cache-key \
    apt-get update \
    && apt-get upgrade --yes --with-new-pkgs \
    && apt-get install --yes --no-install-recommends \
        ca-certificates \
        dumb-init \
        libbrotli1 \
        liberror-perl \
        libgnutls30 \
        libgssapi-krb5-2 \
        libidn2-0 \
        libnghttp2-14 \
        libpcre2-8-0 \
        libpsl5 \
        libssh2-1 \
        libzstd1 \
        perl \
        zlib1g \
    && rm -rf /var/lib/apt/lists/*

# Expat 2.11.0-2 from Forky includes the fix for CVE-2026-137951.
# Pin it to Debian Snapshot so rebuilds survive mirror rotation.
FROM --platform=$BUILDPLATFORM scratch AS expat_packages
ADD --checksum=sha256:38a953472710e64f578ae2ed11ad62dba82544ac702e758113f858ec4028fe74 https://snapshot.debian.org/file/ebbc9484646d67899399e34c85783ae9f181a9f6 /amd64/libexpat1.deb
ADD --checksum=sha256:762d08e170ca4db7dc957f6f7bb3885577c3998b3ac2fd4c7f5e332eb4c7a312 https://snapshot.debian.org/file/062e18734b1d7a615e50ba08a690ada38a7f381c /amd64/libexpat1-dev.deb
ADD --checksum=sha256:9b589e7def4d4d2ff44cf07cba1c0fd26b993945328b3e018e9a268313f79440 https://snapshot.debian.org/file/1a55fab66baa1d0b7712c42f286b975e61626a32 /arm64/libexpat1.deb
ADD --checksum=sha256:0663a415461b334f23baffd6f96972926f55b522e5fe40b0158b76a6223bf883 https://snapshot.debian.org/file/eac6fcad7acd7849e10145bc93fb639acf15fd31 /arm64/libexpat1-dev.deb

# Build Git and libcurl on the target Debian release.
FROM base AS build_git
RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
        gcc gettext libc6-dev libbrotli-dev libgnutls28-dev libidn2-dev libkrb5-dev \
        libnghttp2-dev libpcre2-dev libpsl-dev libssh2-1-dev libzstd-dev make pkg-config xz-utils zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*
ADD --checksum=sha256:fc2186817a3966cc99567da5d7284bcd5ed0538d654a634f666ebeeeebe4b174 https://curl.se/download/curl-8.24.0.tar.xz /tmp/curl.tar.xz
WORKDIR /src/curl
RUN tar -xJf /tmp/curl.tar.xz --strip-components=1 \
    && ./configure --prefix=/usr/local --disable-static --disable-docs --disable-manual \
        --with-gnutls --with-gssapi --with-nghttp2 --with-libidn2 --with-libpsl \
        --with-libssh2 --with-brotli --with-zstd --with-ca-bundle=/etc/ssl/certs/ca-certificates.crt \
    && make -j"$(nproc)" install \
    && ldconfig \
    && curl-config --features | grep -qx GSS-API

ARG TARGETARCH
RUN --mount=type=bind,from=expat_packages,target=/tmp/expat \
    dpkg -i "/tmp/expat/$TARGETARCH/libexpat1.deb" "/tmp/expat/$TARGETARCH/libexpat1-dev.deb"

ADD --checksum=sha256:f0b0bf89264b9bd2e1c640363e7529643989da76281600473c50745cd34a607f https://www.kernel.org/pub/software/scm/git/git-2.56.1.tar.xz /tmp/git.tar.xz
WORKDIR /src/git
RUN tar -xJf /tmp/git.tar.xz --strip-components=1 \
    && make -j"$(nproc)" prefix=/usr gitexecdir=/usr/lib/git-core DESTDIR=/out INSTALL_STRIP=-s \
        NO_RUST=1 NO_TCLTK=1 NO_OPENSSL=1 USE_LIBPCRE2=1 install \
    && mkdir -p /out/usr/local/lib \
    && cp -a /usr/local/lib/libcurl.so.4* /out/usr/local/lib/

# Trixie's OpenSSH client is affected by CVE-2026-60002. Build the client
# tools for Trixie until a fixed package is available for this base.
FROM build_git AS build_ssh
RUN apt-get update \
    && apt-get install --yes --no-install-recommends libedit-dev libfido2-dev libssl-dev \
    && rm -rf /var/lib/apt/lists/*
ADD --checksum=sha256:9ae44872090cf2f06b3cf9ff147e7f16f309671340763ed2f99248398ae29d5b https://cdn.openbsd.org/pub/OpenBSD/OpenSSH/portable/openssh-10.6p2.tar.gz /tmp/openssh.tar.gz
WORKDIR /src/openssh
RUN tar -xzf /tmp/openssh.tar.gz --strip-components=1 \
    && ./configure --prefix=/usr --sysconfdir=/etc/ssh --libexecdir=/usr/lib/openssh \
        --with-kerberos5=/usr --with-libedit --with-security-key-builtin \
    && make -j"$(nproc)" ssh scp sftp ssh-add ssh-agent ssh-keygen ssh-keyscan ssh-pkcs11-helper ssh-sk-helper \
    && install -d /ssh/usr/bin /ssh/usr/lib/openssh \
    && install -s ssh scp sftp ssh-add ssh-agent ssh-keygen ssh-keyscan /ssh/usr/bin \
    && install -s ssh-pkcs11-helper ssh-sk-helper /ssh/usr/lib/openssh \
    && install -Dm644 ssh_config /ssh/etc/ssh/ssh_config \
    && install -Dm644 LICENCE /ssh/usr/share/doc/openssh-client/copyright

############################################
# Healthcheck Binary
# Go compiles for the target architecture on the build platform, so
# this stage does not run under emulation.
############################################
FROM --platform=$BUILDPLATFORM golang:1.27.5-alpine3.24@sha256:73ccbb50bd7aee45389a12248d61e76f144a841429551fd6208201b535b09868 AS go_builder
ENV GOTOOLCHAIN=local
FROM go_builder AS build_healthcheck
WORKDIR /app
ARG TARGETOS
ARG TARGETARCH
COPY ./extra/healthcheck.go ./extra/healthcheck.go
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
    go build -trimpath -ldflags="-s -w" -o ./extra/healthcheck ./extra/healthcheck.go

# Rebuild Compose with patched networking, SSH, gRPC, Docker CLI, and OpenTelemetry
# dependencies. The upstream Compose 5.8.1 binary still links code affected by
# CVE-2026-128085, CVE-2026-97044, and CVE-2026-97047.
FROM go_builder AS build_compose
WORKDIR /src
ARG TARGETOS
ARG TARGETARCH
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    compose_version=v5.8.1 \
    && go mod download "github.com/docker/compose/v5@$compose_version" \
    && cp -R "/go/pkg/mod/github.com/docker/compose/v5@$compose_version/." . \
    && chmod u+w go.mod go.sum \
    && go get golang.org/x/net@v0.65.0 golang.org/x/crypto@v0.62.0 go.opentelemetry.io/otel/sdk@v1.48.0 \
        google.golang.org/grpc@v1.85.1 github.com/docker/cli@v29.10.2+incompatible \
    && CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
        go build -mod=mod -trimpath -ldflags="-s -w -X github.com/docker/compose/v5/internal.Version=$compose_version" -o /docker-compose ./cmd

############################################
# Build
############################################
FROM base AS build
WORKDIR /app
ARG APP_VERSION
COPY --chown=node:node  ./package.json ./package.json
COPY --chown=node:node  ./package-lock.json ./package-lock.json
RUN npm ci --omit=dev
RUN node -e "require('node:sqlite'); require('@homebridge/node-pty-prebuilt-multiarch')"
# The release stage has no npm, so the version is set here
RUN if [ -n "$APP_VERSION" ]; then npm pkg set version="$APP_VERSION"; fi

############################################
# Frontend
# Built here so that `docker build` alone produces a working image. Without this
# stage the image starts and then exits on a missing frontend-dist/index.html.
# --platform=$BUILDPLATFORM: the output is arch-independent JS/CSS, so a
# multi-arch build must not recompile it per target under QEMU. This stage only
# needs Node.js, thus it starts from the plain node image.
############################################
FROM --platform=$BUILDPLATFORM node:22.24.0-trixie-slim@sha256:45721e27b64d8e502e2f73c1662ecc4ec1e21da6c750402cbff7b508b4e42298 AS frontend_build
WORKDIR /app
ARG APP_VERSION
COPY --chown=node:node  ./package.json ./package.json
COPY --chown=node:node  ./package-lock.json ./package-lock.json
RUN npm ci
# The interface shows this version, and it must agree with the backend
RUN if [ -n "$APP_VERSION" ]; then npm pkg set version="$APP_VERSION"; fi
COPY --chown=node:node  ./tsconfig.json ./tsconfig.json
COPY --chown=node:node  ./common ./common
COPY --chown=node:node  ./frontend ./frontend
RUN npm run build:frontend

############################################
# ⭐ Main Image
############################################
FROM base AS release
WORKDIR /app
RUN apt-get update \
    && apt-get install --yes --no-install-recommends libedit2 libfido2-1 \
    && rm -rf /var/lib/apt/lists/*
# The server never runs npm. Removing it, and corepack, removes their
# bundled dependencies from the image.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
        /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
COPY --from=docker_cli /usr/local/bin/docker /usr/local/bin/docker
COPY --chown=node:node --from=build_healthcheck /app/extra/healthcheck /app/extra/healthcheck
COPY --from=build_compose /docker-compose /usr/local/libexec/docker/cli-plugins/docker-compose
COPY --from=docker_cli /usr/local/libexec/docker/cli-plugins/docker-buildx /usr/local/libexec/docker/cli-plugins/docker-buildx
COPY --from=build_git /out/usr/ /usr/
COPY --from=build_git /src/curl/COPYING /usr/local/share/doc/curl/COPYING
COPY --from=build_ssh /ssh/ /
ARG TARGETARCH
RUN --mount=type=bind,from=expat_packages,target=/tmp/expat \
    dpkg -i "/tmp/expat/$TARGETARCH/libexpat1.deb" \
    && ldconfig \
    && ldd /usr/lib/git-core/git-http-push > /tmp/git-http-libraries \
    && grep -Fq 'libcurl.so.4 => /usr/local/lib/libcurl.so.4' /tmp/git-http-libraries \
    && grep -Eq 'libexpat\.so\.1 => /(usr/)?lib/[^/ ]+/libexpat\.so\.1 ' /tmp/git-http-libraries \
    && ! grep -Fq 'not found' /tmp/git-http-libraries \
    && rm /tmp/git-http-libraries
COPY --from=build /app/node_modules /app/node_modules
# Only what the server needs at runtime. package.json comes from the build
# stage, which holds the version of the image.
COPY --chown=node:node --from=build /app/package.json ./package.json
COPY --chown=node:node ./tsconfig.json ./
COPY --chown=node:node ./backend ./backend
COPY --chown=node:node ./common ./common
COPY --chown=node:node ./extra/reset-password.ts ./extra/reset-password.ts
COPY --chown=node:node --from=frontend_build /app/frontend-dist /app/frontend-dist
# Dockge has tsx on the PATH. Keep that for compose files and commands that
# call it, pointing at the version of the lock file.
RUN mkdir ./data && ln -s /app/node_modules/.bin/tsx /usr/local/bin/tsx


# It is just for safe, as by default, it is disabled in the latest Node.js now.
# Read more:
# - https://github.com/sagemathinc/cocalc/issues/6963
# - https://github.com/microsoft/node-pty/issues/630#issuecomment-1987212447
ENV UV_USE_IO_URING=0

VOLUME /app/data
EXPOSE 5001
HEALTHCHECK --interval=60s --timeout=30s --start-period=60s --retries=5 CMD extra/healthcheck
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
# The tsx of the lock file, not a global install
CMD ["/app/node_modules/.bin/tsx", "./backend/index.ts"]
