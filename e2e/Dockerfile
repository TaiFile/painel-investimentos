FROM eclipse-temurin:21-jre-noble AS java

# A versão precisa ser a mesma do @playwright/test no package.json.
FROM mcr.microsoft.com/playwright:v1.66.1-noble
WORKDIR /e2e
COPY package.json package-lock.json ./
RUN npm ci
# O e2e usa o servidor MCP de verdade, o mesmo que o Claude usa.
COPY --from=java /opt/java/openjdk /opt/java/openjdk
COPY --from=backend /app /app
ENV PATH="/opt/java/openjdk/bin:$PATH"
COPY . ./
CMD ["npx", "playwright", "test"]
