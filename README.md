# Painel de investimentos

Acompanha uma carteira de bolsa: evolução, comparação com o Ibovespa, preço médio, rendimentos, metas e um resumo do dia em linguagem simples. O Claude lê e atualiza os dados por MCP. **Não executa ordens e não recomenda investimentos.**

## Rodar

Instale o [Docker Desktop](https://docs.docker.com/desktop/setup/install/mac-install/) e dê **dois cliques em `painel.command`** (ou rode `./painel.command`). Ele abre o Docker, cria o `.env` com uma senha se faltar, sobe o painel, confere cada parte e abre a página.

Sem o atalho: `docker compose up -d --build --wait && ./testar.sh smoke`.

O painel fica em http://localhost:8080. Na primeira vez, o backend cria as tabelas e carrega a seed.

## Dados e seed

Tudo fica no Postgres, no volume `dados-do-banco`. A seed só entra em banco vazio, uma única vez.

| Arquivo em `backend/seeds/` | O que é | Vai para o git? |
|---|---|---|
| `carteira.local.json` | Sua carteira | Não |
| `carteira.exemplo.json` | Carteira fictícia, para testar ou mostrar | Sim |

A seed é escolhida pela variável `SEED` do `.env`. Para começar de novo com ela, apague o banco: `docker compose down -v` e depois `docker compose up -d`. **Isso apaga também o que foi registrado depois.**

Você também pode atualizar a carteira pela página, em **Movimentações > Importar extrato da B3** (B3 > Extratos > Movimentação > Excel).

| Para | Comando |
|---|---|
| Atualizar depois de mudar o código | `docker compose up -d --build` |
| Parar | `docker compose down` |
| Ver logs | `docker compose logs -f backend` |
| Fazer backup | `docker compose exec -T banco pg_dump -U painel -Fc painel > backup.dump` |

## Conectar ao Claude

Com os containers no ar, adicione ao `claude_desktop_config.json` (Claude Desktop > Configurações > Desenvolvedor) e reabra o app:

```json
{
  "mcpServers": {
    "painel-investimentos": {
      "command": "/usr/local/bin/docker",
      "args": ["exec", "-i", "painel-investimentos-backend-1", "node", "dist/mcp.js"]
    }
  }
}
```

Se o caminho do Docker for outro, veja com `which docker`. No Claude Code: `claude mcp add painel -- docker exec -i painel-investimentos-backend-1 node dist/mcp.js`.

Depois é só pedir: "registre o fechamento de hoje no meu painel" ou "comprei 2 PETR4 a R$ 30".

## Arquitetura

**Backend** (TypeScript, Express, Postgres): vertical slices. Cada pasta em `features/` tem tudo daquela funcionalidade.

```
backend/src/
  features/
    carteira/        painel, preço médio, histórico
    operacoes/       compras e vendas
    proventos/       rendimentos e dividendos
    fechamentos/     preços e resumo do dia
    importacao-b3/   leitura do extrato
    detalhe-ativo/   histórico de um ativo
    metas/           metas de valor da carteira
    seed/            carga inicial de um banco vazio
    ativos/          cadastro usado pelas outras fatias
  common/            validação, erros, HTTP e MCP
  infrastructure/    conexão e migrações
  main.ts            API HTTP
  mcp.ts             servidor MCP
backend/migrations/  estrutura do banco
backend/seeds/       dados iniciais
```

Em cada fatia: `*.schema.ts` valida, `*.service.ts` tem a regra, `*.routes.ts` expõe em HTTP e `*.tools.ts` expõe ao Claude.

**Frontend** (React, Vite): camadas por responsabilidade.

```
frontend/src/
  domain/            modelos e cálculos, sem React e sem rede
  application/       hooks que coordenam a tela
  infrastructure/    chamadas à API e preferências
  presentation/      layout, páginas, componentes, formatação e estilo
```

Para trocar o visual por outro template, refaça só `presentation/`. As cores ficam no topo de `estilo.css`.

## Segurança

- Sua carteira (`*.local.json`), o `.env`, extratos e backups não vão para o git.
- Antes de cada commit, `.githooks/pre-commit` barra esses arquivos e também a senha do banco, os ativos e os preços da sua carteira escritos em qualquer outro lugar. O `painel.command` liga essa trava. Para ligar à mão: `git config core.hooksPath .githooks`.
- O painel só aceita conexões deste computador. Ele ainda não tem login, então não o publique na internet assim.

## Testes

Rodam no Docker, sem precisar de Node, em um banco à parte que some no fim.

| Comando | O que confere |
|---|---|
| `./testar.sh smoke` | Se o seu painel no ar está de pé: página, backend, banco, contas, proteção e MCP. Só leitura |
| `./testar.sh unit` | Contas e regras do back; cálculos e componentes do front |
| `./testar.sh integracao` | API e MCP com Postgres real; telas do front com a API simulada |
| `./testar.sh e2e` | Fluxos essenciais no navegador, com tudo ligado |
| `./testar.sh tudo` | unit, integracao e e2e |

O `painel.command` já roda o smoke. Rode `tudo` antes de enviar para o git. Quando um e2e falha, o relatório fica em `e2e/resultado/relatorio/index.html`.

No GitHub, `.github/workflows/testes.yml` roda tudo isso a cada envio, com a carteira fictícia. Não faz deploy. Se um e2e falhar, baixe o `relatorio-e2e` na página da execução.

## Desenvolver

Node 22.18 ou mais novo.

```bash
docker compose up -d banco
cd backend && npm install
export DATABASE_URL=postgres://painel:SUA_SENHA@127.0.0.1:5433/painel
npm run dev      # API na porta 3333
npm test         # usa schemas temporários, não toca nos seus dados

cd frontend && npm install && npm run dev   # http://localhost:5173
```

## Antes de publicar na internet

- Criar login. Hoje a API só aceita acesso deste computador (`common/http.ts`).
- Expor o MCP por HTTP com autenticação, para as tarefas agendadas do Claude alcançarem o painel.
- Usar HTTPS e backup automático do banco.

`.env`, `carteira.local.json`, planilhas e backups estão no `.gitignore`. Não os envie para o git.
