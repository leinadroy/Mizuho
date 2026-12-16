# Web Mizuho (Next.js, output standalone). Build dari akar repo: docker build -f apps/web/Dockerfile .
# API_URL dibaca saat jalan (server-side), mis. http://api:4000/api.
FROM node:22-bookworm-slim AS build
ENV NPM_CONFIG_LEGACY_PEER_DEPS=true NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY packages/shared/package.json packages/shared/package-lock.json packages/shared/
RUN npm --prefix packages/shared ci
COPY packages/shared packages/shared
RUN npm --prefix packages/shared run build
COPY apps/web/package.json apps/web/package-lock.json apps/web/
RUN npm --prefix apps/web ci
COPY apps/web apps/web
RUN npm --prefix apps/web run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static apps/web/.next/static
COPY --from=build /app/apps/web/public apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
