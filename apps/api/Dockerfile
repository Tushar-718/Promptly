# Build from the repo root:  docker build -f apps/api/Dockerfile -t promptly-api .

# ---- build stage: install everything and bundle the API into one file ----
FROM node:24-slim AS build
WORKDIR /app
RUN corepack enable

# Copy only the package files first, so Docker can reuse the install step when code changes.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter @promptly/api...

COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @promptly/api build

# ---- runtime stage: Node and the one bundled file, nothing else ----
FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/api/dist ./dist
USER node
EXPOSE 4000
CMD ["node", "--enable-source-maps", "dist/server.mjs"]