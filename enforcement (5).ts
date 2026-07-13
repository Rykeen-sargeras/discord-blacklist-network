FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /app
COPY . .
ENV DATABASE_URL=postgresql://placeholder:placeholder@localhost:5432/placeholder
RUN pnpm install --no-frozen-lockfile
RUN pnpm --filter @blacklist/config build \
 && pnpm --filter @blacklist/shared build \
 && pnpm --filter @blacklist/database build \
 && pnpm --filter @blacklist/api build

FROM node:22-alpine AS runtime
RUN corepack enable
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app /app
EXPOSE 3001
CMD ["sh", "-c", "pnpm db:deploy && pnpm db:seed && pnpm start:api"]
