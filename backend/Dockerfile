# EventHub backend — multi-stage build.
# Stage 1 installs dependencies (with the native toolchain bcrypt
# needs when no prebuilt binary matches) and compiles the API +
# seed. Stage 2 is a slim runtime that applies migrations on
# start, so a fresh deploy can never serve against a stale
# schema (≈ Flyway/Liquibase migrate-on-boot in Spring).

FROM node:22-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl python3 make g++
COPY package.json package-lock.json ./
RUN npm ci
COPY prisma ./prisma
RUN npx prisma generate
COPY tsconfig.json tsconfig.build.json tsconfig.seed.json nest-cli.json ./
COPY src ./src
RUN npm run build && npm run build:seed

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl wget
# Full node_modules are copied (not pruned) because the Prisma
# CLI is a devDependency yet `prisma migrate deploy` must run at
# container start. Image size is traded for deploy correctness.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-seed ./dist-seed
COPY --from=build /app/prisma ./prisma
COPY package.json ./
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- "http://localhost:${PORT:-4000}/api/health" || exit 1
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
