FROM node:24-alpine AS dependencias
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Usado só pelo docker-compose.testes.yml
FROM dependencias AS testes
COPY . .
CMD ["npm", "test"]

FROM dependencias AS build
COPY index.html tsconfig.json tsconfig.build.json vite.config.ts ./
COPY src ./src
RUN npm run build

FROM nginx:1.28-alpine AS producao
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
