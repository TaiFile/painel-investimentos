# O contexto é a raiz do projeto: o e2e usa o servidor MCP do backend de verdade.
FROM node:24-alpine AS backend
WORKDIR /backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/tsconfig.json backend/tsconfig.build.json ./
COPY backend/src ./src
RUN npm run build && npm prune --omit=dev

# A versão precisa ser a mesma do @playwright/test no package.json.
FROM mcr.microsoft.com/playwright:v1.66.1-noble
WORKDIR /e2e
COPY e2e/package.json e2e/package-lock.json ./
RUN npm ci
COPY --from=backend /backend /backend
COPY e2e ./
CMD ["npx", "playwright", "test"]
