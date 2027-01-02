# Painel de investimentos

Acompanha uma carteira de bolsa: evolução, comparação com o Ibovespa, preço médio, rendimentos, notícias e um resumo do dia em linguagem simples. O Claude lê e atualiza os dados por MCP. **Não executa ordens e não recomenda investimentos.**

## Rodar

Instale o Docker de um destes jeitos:

- **Só pelo Terminal, com [Colima](https://github.com/abiosoft/colima):**
  ```bash
  brew install colima docker docker-compose docker-buildx
  mkdir -p ~/.docker/cli-plugins
  ln -sfn "$(brew --prefix)/opt/docker-compose/bin/docker-compose" ~/.docker/cli-plugins/docker-compose
  ln -sfn "$(brew --prefix)/opt/docker-buildx/bin/docker-buildx" ~/.docker/cli-plugins/docker-buildx
  colima start
  ```
- **Com janela:** [Docker Desktop](https://docs.docker.com/desktop/setup/install/mac-install/).

Depois, dê **dois cliques em `painel.command`** (ou rode `./painel.command`). Ele liga o Docker, cria o `.env` com uma senha se faltar, sobe o painel, confere cada parte e abre a página.

Sem o atalho: `docker compose up -d --build --wait && ./testar.sh smoke`.

O painel fica em http://localhost:8080. Na primeira vez, o backend cria as tabelas e carrega a seed.

## Dados e seed

Tudo fica no Postgres, no volume `dados-do-banco`. A seed só entra em banco vazio, uma única vez.

| Arquivo em `backend/seeds/` | O que é | Vai para o git? |
|---|---|---|
| `carteira.local.json` | Sua carteira | Não |
| `carteira.exemplo.json` | Carteira fictícia, para testar ou mostrar | Sim |

A seed é escolhida pela variável `SEED` do `.env`. Para começar de novo com ela, apague o banco: `docker compose down -v` e depois `docker compose up -d`. **Isso apaga também o que foi registrado depois.**

Você também pode atualizar a carteira pela página, em **Visão geral > Movimentações > Importar extrato da B3** (B3 > Extratos > Movimentação > Excel).

| Para | Comando |
|---|---|
| Atualizar depois de mudar o código | `docker compose up -d --build` |
| Parar | `docker compose down` |
| Ver logs | `docker compose logs -f backend` |
| Fazer backup | `docker compose exec -T banco pg_dump -U painel -Fc painel > backup.dump` |

## Atualização automática

Com o painel ligado, tudo se atualiza sozinho: os preços de hora em hora, em dias úteis, das 10h30 às 18h30, e o banco e a corretora de 3 em 3 horas, todos os dias, das 7h às 22h. Ao ligar, ou quando o computador acorda, ele recupera o que faltou. O preço do Tesouro Direto e o CDI saem no dia útil seguinte.

### Seus bancos

Com o [Pluggy Passport](https://passport.pluggy.ai), gratuito para uso pessoal, o painel lê sozinho as compras, vendas e rendimentos das suas ações e fundos, o Tesouro, as contas que rendem, os cofrinhos e os gastos na conta e no cartão. Só leitura. O extrato fica gravado só no banco do painel, no seu computador.

1. No Passport, conecte seus bancos. Use sempre a opção de Open Finance, em que o login é no app do próprio banco.
2. Em **Acesso via API**, crie um time pessoal, selecione as conexões e clique em **Criar acesso**.
3. Copie para o `.env`: o Client ID em `PLUGGY_CLIENT_ID`, o Client Secret em `PLUGGY_CLIENT_SECRET` e, em `PLUGGY_ITENS`, o itemId de cada banco (em **Conexões na API**), separados por vírgula.
4. Rode o `painel.command`.

As chaves dão acesso ao seu extrato: não as cole em conversas nem em outros arquivos. Para cortar o acesso, revogue no Passport ou no app do banco.

## Conectar ao Claude

Com o painel ligado, dê **dois cliques em `conectar-claude.command`**. Ele inclui o painel na configuração do Claude Desktop, sem tirar o que já existe lá, e guarda uma cópia antes. Só precisa uma vez; depois, basta o painel estar ligado. Se você conectou quando o backend era em TypeScript, abra o arquivo de novo: o comando mudou.

No Claude Code: `claude mcp add painel -- docker exec -i painel-investimentos-backend-1 /app/mcp`.

Depois é só pedir: "registre o fechamento de hoje no meu painel" ou "comprei 2 PETR4 a R$ 30".

## Arquitetura

| Pasta | O que é |
|---|---|
| `backend/` | API e servidor MCP em Kotlin, com Spring Boot e Postgres. Uma pasta por funcionalidade em `features/`, com as camadas dentro |
| `frontend/` | Página em React, com Vite, em camadas |
| `e2e/`, `smoke/` | Testes no navegador e conferência do painel no ar |
| `docs/` | Regras, contexto, testes e decisões |

A organização segue o template [WebProjectDemo](https://github.com/TaiFile/WebProjectDemo). Comece pelo [índice da documentação](./docs/README.md):

- [Onde fica cada coisa, regras de negócio e fontes de dados](./docs/CONTEXTO.md)
- [Regras de arquitetura, segurança e git](./docs/REGRAS_GERAIS.md)
- [Guia para agentes de IA](./docs/IA.md), que o Claude Code carrega sozinho pelo `CLAUDE.md`

Para trazer o gráfico dos seus ativos, o Yahoo Finance recebe **só o código** deles, nunca quantidade nem valor.

## Segurança

- Sua carteira (`*.local.json`), o `.env`, extratos e backups não vão para o git.
- Antes de cada commit, `.githooks/pre-commit` barra esses arquivos e também a senha do banco, os ativos e os preços da sua carteira escritos em qualquer outro lugar. O `painel.command` liga essa trava. Para ligar à mão: `git config core.hooksPath .githooks`.
- O painel só aceita conexões deste computador. Ele ainda não tem login, então não o publique na internet assim.

## Testes

Rodam no Docker, sem precisar de Java nem de Node, em um banco à parte que some no fim.

| Comando | O que confere |
|---|---|
| `./testar.sh smoke` | Se o seu painel no ar está de pé: página, backend, banco, contas, proteção e MCP. Só leitura |
| `./testar.sh unit` | Contas e regras do back; cálculos e componentes do front |
| `./testar.sh integracao` | API e MCP com Postgres real; telas do front com a API simulada |
| `./testar.sh e2e` | Todos os fluxos da tela no navegador, com o Playwright e tudo ligado |
| `./testar.sh tudo` | unit, integracao e e2e |

O `painel.command` já roda o smoke. Rode `tudo` antes de enviar para o git. Quando um e2e falha, o relatório fica em `e2e/resultado/relatorio/index.html`.

No GitHub, `.github/workflows/testes.yml` roda tudo isso a cada envio, com a carteira fictícia. Não faz deploy. Se um e2e falhar, baixe o `relatorio-e2e` na página da execução.

## Desenvolver

Com Java 21, Maven, Node 22 ou mais novo (`brew install openjdk@21 maven node`) e o Docker aberto:

```bash
./dev.sh
```

Liga o banco, o back (porta 3333) e o front em http://localhost:5173, e atualiza a cada mudança no código. Usa um banco à parte, `painel_dev`, com a carteira fictícia: seus dados reais não são tocados. Ctrl+C desliga o back e o front.

Os testes que não usam banco também rodam sem Docker: `cd frontend && npm test` e `cd backend && mvn test -DexcludedGroups=integracao`.

## Antes de publicar na internet

- Criar login. Hoje a API só aceita acesso deste computador (`common/Http.kt`).
- Expor o MCP por HTTP com autenticação, para as tarefas agendadas do Claude alcançarem o painel.
- Usar HTTPS e backup automático do banco.

`.env`, `carteira.local.json`, planilhas e backups estão no `.gitignore`. Não os envie para o git.
