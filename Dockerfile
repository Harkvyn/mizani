# Build dari direktori web/. Secret hanya diberikan saat runtime.
# Security release 2026-10-21 (includes CVE-2026-111497 fix).
FROM node:22.23.4-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates gosu \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate && DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build npm run build
RUN node scripts/prepare-ocr.mjs

FROM build AS production-deps
RUN npm prune --omit=dev

FROM base AS run
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV UPLOAD_DIR=/app/storage/uploads
ENV OCR_LANG_DIR=/app/ocr-data
ENV INTERNAL_CRON_ENABLED=true
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/src/lib/config.js ./src/lib/config.js
COPY --from=build /app/ocr-data ./ocr-data
COPY --from=build /app/package.json /app/package-lock.json /app/next.config.mjs ./
RUN chmod +x scripts/docker-entrypoint.sh
EXPOSE 3000
# Entrypoint memperbaiki izin volume baru, lalu turun ke user node.
# Migrasi/seed merupakan langkah release terpisah, tidak diulang saat cold start.
ENTRYPOINT ["/app/scripts/docker-entrypoint.sh"]
CMD ["sh", "-c", "exec node node_modules/next/dist/bin/next start --hostname 0.0.0.0 --port \"${PORT:-3000}\""]
