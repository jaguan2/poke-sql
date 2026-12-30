FROM node:24-alpine AS ui
WORKDIR /build/web
COPY web/package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts --no-audit --no-fund
COPY scripts ../scripts
COPY web .
RUN npm run build

FROM node:24-alpine
WORKDIR /srv
COPY server/package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY server .
COPY --from=ui /build/web/dist ./dist
USER node
EXPOSE 8080
CMD ["node", "index.mjs"]
