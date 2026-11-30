# syntax=docker/dockerfile:1.7

ARG CERTSCORE_LAMBDA_RUNTIME_BASE=lambda-runtime-base

FROM node:22-bookworm-slim AS build

WORKDIR /workspace
ENV CI=1

RUN corepack enable && corepack prepare pnpm@10.6.3 --activate

COPY .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY patches ./patches
COPY apps/v2-dag-lambda/package.json ./apps/v2-dag-lambda/package.json
COPY packages/certscore-contracts/package.json ./packages/certscore-contracts/package.json
COPY packages/certscore-mcp/package.json ./packages/certscore-mcp/package.json
COPY packages/certscore-report-adapter/package.json ./packages/certscore-report-adapter/package.json
COPY packages/certscore-review-engine/package.json ./packages/certscore-review-engine/package.json
COPY packages/certscore-scan-core/package.json ./packages/certscore-scan-core/package.json
COPY packages/certscore-sdk/package.json ./packages/certscore-sdk/package.json
COPY packages/certscore-vendor-resolver/package.json ./packages/certscore-vendor-resolver/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/validation-shared/package.json ./packages/validation-shared/package.json
COPY packages/web-bot-auth/package.json ./packages/web-bot-auth/package.json

RUN --mount=type=cache,id=wc01-v2-dag-lambda-pnpm-store,target=/pnpm/store \
  pnpm config set store-dir /pnpm/store \
  && pnpm install --frozen-lockfile

# Stage external runtime packages before copying code so code-only builds reuse the layer.
RUN --mount=type=cache,id=wc01-v2-dag-lambda-pnpm-store,target=/pnpm/store \
  pnpm --filter @website-signal-risk-scanner/v2-dag-lambda --prod deploy --legacy /lambda-deps
RUN node -e "const fs=require('fs');const p='/lambda-deps/node_modules/playwright-core/';if(require(p+'package.json').version!=='1.58.2'||!fs.readFileSync(p+'lib/server/chromium/crNetworkManager.js','utf8').includes('certscoreConnectionId'))process.exit(1)"
RUN mkdir -p /lambda/node_modules \
  && cp -RL /lambda-deps/node_modules/sharp /lambda/node_modules/sharp \
  && cp -RL /lambda-deps/node_modules/@img /lambda/node_modules/@img \
  && rm -rf /lambda/node_modules/@img/sharp-linuxmusl-* /lambda/node_modules/@img/sharp-libvips-linuxmusl-* \
  && cp -RL /lambda-deps/node_modules/detect-libc /lambda/node_modules/detect-libc \
  && cp -RL /lambda-deps/node_modules/semver /lambda/node_modules/semver \
  && mkdir -p /lambda/node_modules/@napi-rs \
  && cp -R /lambda-deps/node_modules/pdf-parse /lambda/node_modules/pdf-parse \
  && cp -R /lambda-deps/node_modules/pdfjs-dist /lambda/node_modules/pdfjs-dist \
  && cp -R /lambda-deps/node_modules/@napi-rs/canvas /lambda/node_modules/@napi-rs/canvas \
  && cp -R /lambda-deps/node_modules/@napi-rs/canvas-linux-x64-gnu /lambda/node_modules/@napi-rs/canvas-linux-x64-gnu \
  && cp -R /lambda-deps/node_modules/playwright /lambda/node_modules/playwright \
  && cp -R /lambda-deps/node_modules/playwright-core /lambda/node_modules/playwright-core

COPY packages ./packages
COPY apps/v2-dag-lambda/src ./apps/v2-dag-lambda/src
COPY apps/v2-dag-lambda/tsconfig.json ./apps/v2-dag-lambda/tsconfig.json
COPY apps/v2-dag-lambda/runtime-bootstrap.mjs ./apps/v2-dag-lambda/runtime-bootstrap.mjs

# The scanner's retained GPC proof reader imports a compiled contracts submodule.
RUN pnpm --filter @certscore/contracts build \
  && pnpm --filter @website-signal-risk-scanner/v2-dag-lambda bundle

# Validate after bundling so a database refresh can reuse compiled application layers.
COPY config/iplocate/*.mmdb ./config/iplocate/
COPY scripts/verify-iplocate.mjs ./scripts/verify-iplocate.mjs
RUN node scripts/verify-iplocate.mjs

FROM node:22-bookworm-slim AS lambda-runtime-base

WORKDIR /var/task
ARG CERTSCORE_LAMBDA_BROWSER_PACKAGE=chromium
ARG CERTSCORE_LAMBDA_BROWSER_EXECUTABLE=/usr/bin/chromium
ENV NODE_ENV=production \
    CERTSCORE_CHROMIUM_EXECUTABLE_PATH=${CERTSCORE_LAMBDA_BROWSER_EXECUTABLE} \
    CERTSCORE_V2_DAG_LAMBDA_ARTIFACT_DIR=/tmp/certscore-v2-dag-lambda

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ${CERTSCORE_LAMBDA_BROWSER_PACKAGE} \
    fonts-liberation \
  && rm -rf /var/lib/apt/lists/* /tmp/*

FROM ${CERTSCORE_LAMBDA_RUNTIME_BASE} AS runtime

WORKDIR /var/task
# Keep the database layer reusable across application-only releases.
COPY --from=build /workspace/config/iplocate /opt/iplocate
COPY --from=build /lambda/node_modules ./node_modules
COPY apps/v2-dag-lambda/runtime-bootstrap.mjs ./runtime-bootstrap.mjs
COPY --from=build /workspace/apps/v2-dag-lambda/dist-bundle/src/handler.js ./src/handler.js

ARG BUILD_GIT_SHA=""
ARG BUILD_IMAGE_TAG=""
ARG SCANNER_RUNTIME_VERSION="certscore-v2-dag-parallel-path"
ENV BUILD_GIT_SHA="${BUILD_GIT_SHA}" \
    BUILD_IMAGE_TAG="${BUILD_IMAGE_TAG}" \
    SCANNER_RUNTIME_VERSION="${SCANNER_RUNTIME_VERSION}" \
    CERTSCORE_ACCEPT_GATE_PRODUCTION_ENFORCE=1 \
    CERTSCORE_REJECT_GATE_PRODUCTION_ENFORCE=1

ENTRYPOINT ["node", "runtime-bootstrap.mjs"]
CMD ["src/handler.handler"]
