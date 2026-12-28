FROM node:24-alpine AS dependencias
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Usado só pelo docker-compose.testes.yml
FROM dependencias AS testes
COPY . .
CMD ["npm", "test"]

FROM dependencias AS build
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine AS producao
ENV NODE_ENV=production
WORKDIR /app
# O dono precisa ser o node: no computador, os arquivos podem ser legíveis só para você.
COPY --chown=node:node --from=build /app/package.json ./
COPY --chown=node:node --from=build /app/node_modules ./node_modules
COPY --chown=node:node --from=build /app/dist ./dist
COPY --chown=node:node migrations ./migrations
USER node
EXPOSE 3333
CMD ["node", "dist/main.js"]
