FROM maven:3.9-eclipse-temurin-21 AS dependencias
WORKDIR /app
COPY pom.xml ./
# Baixa tudo com um programa vazio. Assim, mudar o código não baixa as bibliotecas de novo.
RUN mkdir -p src/main/kotlin src/test/kotlin \
 && echo 'fun main() {}' > src/main/kotlin/Vazio.kt \
 && echo 'class VazioTest { @org.junit.jupiter.api.Test fun ok() {} }' > src/test/kotlin/VazioTest.kt \
 && mvn -B -ntp -q package \
 && rm -rf src target
COPY src ./src

# Usado só pelo docker-compose.testes.yml
FROM dependencias AS testes
ENV LC_ALL=C.UTF-8
COPY seeds/carteira.exemplo.json ./seeds/
RUN mvn -o -B -ntp -q test-compile
CMD ["mvn", "-o", "-B", "-ntp", "test"]

FROM dependencias AS build
RUN mvn -o -B -ntp -q -DskipTests package \
 && java -Djarmode=tools -jar target/painel.jar extract --destination pronto

FROM eclipse-temurin:21-jre-alpine AS producao
ENV LC_ALL=C.UTF-8
WORKDIR /app
COPY --from=build /app/pronto ./
COPY --chmod=755 mcp ./mcp
# Um usuário sem nome e sem permissões. O número evita depender do que existe na imagem.
USER 10001:10001
EXPOSE 3333
CMD ["java", "-XX:+UseSerialGC", "-Xmx256m", "-jar", "painel.jar"]
