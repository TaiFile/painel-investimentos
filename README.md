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

Você também pode atualizar a carteira pela página, em **Movimentações > Importar extrato da B3** (B3 > Extratos > Movimentação > Excel).

| Para | Comando |
|---|---|
| Atualizar depois de mudar o código | `docker compose up -d --build` |
| Parar | `docker compose down` |
| Ver logs | `docker compose logs -f backend` |
| Fazer backup | `docker compose exec -T banco pg_dump -U painel -Fc painel > backup.dump` |

## Conectar ao Claude

Com o painel ligado, dê **dois cliques em `conectar-claude.command`**. Ele inclui o painel na configuração do Claude Desktop, sem tirar o que já existe lá, e guarda uma cópia antes. Só precisa uma vez; depois, basta o painel estar ligado. Se você conectou quando o backend era em TypeScript, abra o arquivo de novo: o comando mudou.

No Claude Code: `claude mcp add painel -- docker exec -i painel-investimentos-backend-1 /app/mcp`.

Depois é só pedir: "registre o fechamento de hoje no meu painel" ou "comprei 2 PETR4 a R$ 30".

## Arquitetura

**Backend** (Kotlin, Spring Boot, Postgres): vertical slices. Cada pasta em `features/` tem tudo daquela funcionalidade.

```
backend/src/main/kotlin/painel/
  features/
    carteira/        painel, preço médio, histórico
    operacoes/       compras e vendas
    proventos/       rendimentos e dividendos
    fechamentos/     preços e resumo do dia
    comparacao/      o mesmo dinheiro no CDI e no Ibovespa
    meudia/          resumo do dia e pontos de atenção
    importacaob3/    leitura do extrato
    detalheativo/    histórico de um ativo
    indices/         Selic, IPCA, Ibovespa, IBrX 100, bitcoin, dólar, S&P 500 e os seus ativos
    focus/           projeções de Selic e IPCA do Relatório Focus
    noticias/        títulos sobre investimentos no Brasil, bitcoin e os seus ativos
    seed/            carga inicial de um banco vazio
    ativos/          cadastro usado pelas outras fatias
  common/            validação, erros e HTTP
  infrastructure/    transações, migrações e busca de dados na internet
  mcp/               servidor MCP, usado pelo Claude
  Painel.kt          início de tudo
backend/src/main/resources/db/migration/   estrutura do banco (Flyway)
backend/seeds/                             dados iniciais
```

Em cada fatia: `*Controller` expõe em HTTP, `*Service` tem a regra, `*Repository` fala com o banco e `*Ferramentas` expõe ao Claude. As fatias pequenas ficam num arquivo só.

O banco criado pela versão antiga, em TypeScript, é reconhecido e continua igual. A tabela `metas` ficou nele sem uso.

**Frontend** (React, Vite): camadas por responsabilidade.

```
frontend/src/
  domain/            modelos e cálculos, sem React e sem rede
  application/       hooks que coordenam a tela
  infrastructure/    chamadas à API e preferências
  presentation/      layout, páginas, componentes, formatação e estilo
```

Para trocar o visual por outro template, refaça só `presentation/`. As cores ficam no topo de `estilo.css`.

## Dados da internet

| O quê | Fonte | Atualiza a cada |
|---|---|---|
| Selic, CDI e IPCA | Banco Central (SGS) | 3 a 6 horas; Selic e CDI também toda vez que o backend liga |
| Projeções de Selic e IPCA | Relatório Focus, pela API de Expectativas do Banco Central | toda vez que o backend liga e a cada 6 horas |
| Ibovespa, IBrX 100 (pelo BRAX11), dólar, S&P 500 (pelo IVVB11) e seus ativos | Yahoo Finance, sem API oficial: pode mudar ou parar | 3 horas |
| Bitcoin em reais | Mercado Bitcoin | 3 horas |
| Notícias | RSS do InfoMoney, InvestNews e Livecoins | 20 minutos |

A última resposta boa fica no Postgres. Se uma fonte cair, o painel mostra o que tem e avisa; o resto continua. Para trazer o gráfico dos seus ativos, o Yahoo recebe **só o código** deles, nunca quantidade nem valor.

Na renda fixa, o CDI segue mês a mês o caminho da Selic projetado no Focus (`frontend/src/domain/projecao.ts`). Prós, contras e cenários saem de `analise-renda-fixa.ts` e `presentation/textos/renda-fixa.ts`.

As regras de imposto da calculadora de renda fixa ficam em `frontend/src/domain/calculadoras.ts`, incluindo os 5% de LCI, LCA, CRI e CRA emitidas a partir de 2027 (Lei 15.588/2026).

Os **pontos de atenção** da página de notícias são contas sobre os preços: 10% de variação em um mês, 20% abaixo da máxima de 12 meses ou 40% da carteira em um ativo. As regras ficam em `features/meudia/MeuDia.kt`. O painel não diz o que comprar ou vender.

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
| `./testar.sh e2e` | Fluxos essenciais no navegador, com tudo ligado |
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
