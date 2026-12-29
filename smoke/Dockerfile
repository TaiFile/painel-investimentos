# Node para os testes e, do backend, o Java e o servidor MCP: o mesmo que o Claude usa.
FROM node:24-alpine
COPY --from=backend /opt/java/openjdk /opt/java/openjdk
COPY --from=backend /app /app
ENV PATH="/opt/java/openjdk/bin:$PATH"
USER node
CMD ["node", "--test", "--test-reporter=/smoke/relatorio.mjs", "/smoke/smoke.test.mjs"]
