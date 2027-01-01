# Build from the root of the repository: docker build -f api/server/Dockerfile -t deshkit-api .
FROM node:26-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS build
WORKDIR /repo
RUN npm install --global pnpm@12.21.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/js/package.json packages/js/
COPY packages/boundaries/package.json packages/boundaries/
COPY packages/shared/package.json packages/shared/
COPY api/server/package.json api/server/
RUN pnpm install --frozen-lockfile
COPY tsconfig.json tsconfig.apps.json ./
COPY tools/json-text.ts tools/
COPY packages/js packages/js
COPY packages/boundaries packages/boundaries
COPY packages/shared packages/shared
COPY api/server api/server
RUN pnpm --filter deshkit --filter @deshkit/boundaries --filter @deshkit/api-server build

# Alpine's own Node.js is less than half the size of the official image. The server is one file without packages.
FROM alpine:3.25@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e
RUN apk add --no-cache nodejs && adduser -D -H -u 10001 deshkit
COPY --from=build /repo/api/server/dist/main.mjs /app/main.mjs
COPY LICENSE LICENSE-DATA THIRD_PARTY_NOTICES.md packages/js/ATTRIBUTION.md /app/
USER 10001
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null "http://127.0.0.1:$PORT/healthz" || exit 1
CMD ["node", "/app/main.mjs"]
