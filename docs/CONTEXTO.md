# Contexto do sistema

O que o painel faz e onde está cada coisa. As regras de como desenvolver ficam nas [regras gerais](./REGRAS_GERAIS.md). Se este documento divergir do código, vale o código: corrija aqui no mesmo PR.

## Onde localizar

Backend, em `backend/src/main/kotlin/painel/`:

| Pasta | O que tem | Rotas (`/api`) |
|---|---|---|
| `features/carteira/` | posições, preço médio, totais e histórico | `GET /painel` |
| `features/operacoes/` | compras e vendas | `GET`, `POST /operacoes`, `DELETE /operacoes/{id}` |
| `features/proventos/` | rendimentos, dividendos e JCP | `GET`, `POST /proventos`, `DELETE /proventos/{id}` |
| `features/fechamentos/` | preços e resumo de um pregão | `POST /fechamentos` |
| `features/comparacao/` | o mesmo dinheiro no CDI e no Ibovespa | `GET /comparacao` |
| `features/meudia/` | resumo do dia e pontos de atenção | `GET /meu-dia` |
| `features/importacaob3/` | leitura do extrato da B3 | `POST /importacao-b3` |
| `features/detalheativo/` | histórico de um ativo | `GET /ativos/{ticker}` |
| `features/indices/` | Selic, CDI, IPCA, Ibovespa, IBrX 100, bitcoin, dólar, S&P 500 e os ativos da carteira | `GET /indices`, `GET /taxas` |
| `features/focus/` | projeções de Selic e IPCA | `GET /focus` |
| `features/noticias/` | títulos sobre investimentos no Brasil, bitcoin e os ativos da carteira | `GET /noticias` |
| `features/ativos/` | cadastro de ativos, usado pelas outras features | |
| `features/seed/` | carga inicial de um banco vazio | |
| `common/` | validação, erros, HTTP e números | |
| `infrastructure/` | transações, migrações, cache e busca na internet | |
| `mcp/` | servidor MCP | |
| `SaudeController.kt` | diz ao Docker se o backend e o banco estão de pé | `GET /saude` |

| O que | Onde |
|---|---|
| Estrutura do banco | `backend/src/main/resources/db/migration/` |
| Dados iniciais | `backend/seeds/` |
| Tela | `frontend/src/` |
| Testes de ponta a ponta | `e2e/fluxos/` |
| Conferência do painel no ar | `smoke/` |
| Variáveis de ambiente | `.env.example` e `application.yml` |

## Regras de negócio

- **Dinheiro** fica no banco em centavos inteiros e sai da API em reais.
- **"Hoje"** é sempre o dia no Brasil, mesmo com o servidor em outro fuso.
- **Preço médio**: a compra soma ao custo; a venda baixa o custo na proporção vendida e não muda o preço médio do que sobrou.
- **Saldo**: nenhuma mudança pode deixar uma venda maior do que havia na data. Vale para registrar, excluir e importar.
- **Operação repetida** é recusada até a pessoa confirmar que foram duas. Provento repetido é sempre recusado.
- **Ativo novo** precisa de nome. Sem a classe, ela é deduzida pelo nome.
- **Fechamento**: gravar de novo a mesma data substitui o relatório daquele dia.
- **Falta de preço**: ativo sem preço nenhum fica fora do valor e do investido, e a comparação não é calculada.
- **Importar da B3** de novo não duplica. Um lançamento feito à mão até 7 dias antes da data do extrato é reconhecido como o mesmo.
- **Seed** entra uma única vez, só em banco vazio, tudo ou nada.
- **Pontos de atenção** são contas sobre os preços: 10% de variação em um mês, 20% abaixo da máxima de 12 meses ou 40% da carteira em um ativo. Ficam em `features/meudia/service/MontarMeuDia.kt`.
- **Imposto da renda fixa** fica em `frontend/src/domain/calculadoras.ts`, incluindo os 5% de LCI, LCA, CRI e CRA emitidas a partir de 2027 (Lei 15.588/2026).
- **CDI da renda fixa** segue mês a mês o caminho da Selic projetado no Focus (`frontend/src/domain/projecao.ts`). Prós, contras e cenários saem de `domain/analise-renda-fixa.ts` e `presentation/textos/renda-fixa.ts`.

## O que o Claude pode fazer

As ferramentas do MCP ficam em `features/<nome>/ferramentas/`:

| Ferramenta | O que faz |
|---|---|
| `ver_carteira` | lê posições, totais e o relatório gravado |
| `listar_operacoes`, `registrar_operacao`, `excluir_operacao` | compras e vendas |
| `listar_proventos`, `registrar_provento` | rendimentos |
| `registrar_fechamento` | grava preços e resumo de um pregão |

Excluir provento, importar o extrato e as consultas de mercado existem só na API.

## Dados da internet

| O quê | Fonte | Atualiza a cada |
|---|---|---|
| Selic, CDI e IPCA | Banco Central (SGS) | 3 a 6 horas; Selic e CDI também toda vez que o backend liga |
| Projeções de Selic e IPCA | Relatório Focus, pela API de Expectativas do Banco Central | toda vez que o backend liga e a cada 6 horas |
| Ibovespa, IBrX 100 (pelo BRAX11), dólar, S&P 500 (pelo IVVB11) e os ativos da carteira | Yahoo Finance, sem API oficial: pode mudar ou parar | 3 horas |
| Bitcoin em reais | Mercado Bitcoin | 3 horas |
| Notícias | RSS do InfoMoney, InvestNews e Livecoins | 20 minutos |

A última resposta boa fica no Postgres. Se uma fonte cair, o painel mostra o que tem e avisa; o resto continua.

## Banco da versão antiga

O banco criado pelo backend antigo, em TypeScript, é reconhecido e continua igual (`Migracoes`, em `infrastructure/Banco.kt`). A tabela `metas` ficou nele sem uso.
