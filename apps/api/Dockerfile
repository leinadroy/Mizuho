# API Mizuho (NestJS). Build dari akar repo: docker build -f apps/api/Dockerfile .
# Rahasia (DATABASE_URL, JWT_SECRET, ...) tidak masuk image; diberikan saat container jalan (env_file / environment).
FROM node:22-bookworm-slim AS build
ENV NPM_CONFIG_LEGACY_PEER_DEPS=true
WORKDIR /app
COPY packages/shared/package.json packages/shared/package-lock.json packages/shared/
RUN npm --prefix packages/shared ci
COPY packages/shared packages/shared
RUN npm --prefix packages/shared run build
COPY apps/api/package.json apps/api/package-lock.json apps/api/
COPY apps/api/prisma apps/api/prisma
COPY apps/api/prisma.config.ts apps/api/
RUN npm --prefix apps/api ci
COPY apps/api apps/api
RUN npm --prefix apps/api run build && npm --prefix apps/api prune --omit=dev

FROM node:22-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4000
WORKDIR /app
COPY --from=build /app/packages/shared/package.json packages/shared/
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/package.json apps/api/
COPY --from=build /app/apps/api/node_modules apps/api/node_modules
COPY --from=build /app/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
