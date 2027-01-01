FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/store/package.json apps/store/
COPY packages/core/package.json packages/core/
COPY packages/cli/package.json packages/cli/
COPY packages/create-pogocart/package.json packages/create-pogocart/
RUN npm ci --no-fund --no-audit
COPY . .
ENV BUILD_STANDALONE=1 NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w @pogocart/store

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 POGOCART_DATA_DIR=/data NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/apps/store/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/store/.next/static ./apps/store/.next/static
COPY --from=build --chown=node:node /app/apps/store/public ./apps/store/public
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
CMD ["node", "apps/store/server.js"]
