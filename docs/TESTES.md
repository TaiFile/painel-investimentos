# Testes

Vale para pessoas e para IA. Os comandos estão no [README](../README.md#testes) e os padrões do backend, em [backend/docs/IA.md](../backend/docs/IA.md#testes).

## Quando criar teste

| Mudança | Teste |
|---|---|
| Correção de bug | Obrigatório: um teste que falha antes da correção e passa depois |
| Regra de negócio ou conta com dinheiro | Obrigatório: caso de sucesso e casos de erro |
| Rota ou ferramenta MCP nova ou alterada | Obrigatório: resposta e entrada inválida |
| Proteção de acesso ou dado pessoal | Obrigatório, incluindo a tentativa de acesso indevido |
| Consulta ou migração | Obrigatório, com Postgres real |
| Leitura de fonte externa | Obrigatório: resposta boa, vazia e fora do ar |
| Refatoração | Os testes existentes devem continuar passando. Se não houver, crie antes de refatorar |
| Documentação, texto, formatação ou código sem lógica | Não precisa |

Na dúvida, pergunte: se isto quebrar, alguém percebe antes do usuário? Se não, crie o teste.

## Que tipo usar

Use o mais simples que pegaria o erro:

| Tipo | Para | Onde |
|---|---|---|
| Unitário | contas e regras, sem banco nem rede | `backend/src/test/kotlin/painel/unit/`, `frontend/tests/unit/` |
| Integração | rotas, validação, banco e MCP; telas com a API simulada | `backend/src/test/kotlin/painel/integracao/`, `frontend/tests/integration/` |
| Ponta a ponta | só os fluxos essenciais, no navegador | `e2e/fluxos/` |
| Smoke | se o painel no ar está de pé; só leitura | `smoke/` |

## Como escrever

- Teste o comportamento, não a implementação.
- O nome descreve o resultado esperado: `recusa vender mais do que havia na data`.
- Cada teste roda sozinho, em qualquer ordem, e cria os próprios dados.
- Nunca chame a internet: no backend, use a `InternetFalsa`; no frontend, o MSW.
- Nunca use dados reais da carteira. Invente ativo, preço e quantidade.
- No navegador, espere pelo resultado (`await expect(...)`) em vez de medir uma vez só.

## Regras para a IA

- Em correção de bug, rode o teste antes de corrigir e confirme que ele falha pelo motivo certo.
- Se um teste existente falhar, descubra o motivo. Só altere o teste se o comportamento mudou de propósito, e explique isso no PR.
- Nunca apague, pule ou enfraqueça um teste para a suíte passar.
- Se um teste necessário não puder ser criado ou executado, diga isso e o motivo no PR.
