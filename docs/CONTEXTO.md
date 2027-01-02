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
| `features/evolucao/` | quanto a carteira ou um ativo valeu em cada dia, a comparação com um índice, quanto a pessoa ganhou por dia e por mês, e os preços de um ativo | `GET /evolucao`, `GET /ganhos`, `GET /ativos/{ticker}/precos` |
| `features/atualizacoes/` | atualização automática de preços e rendimentos, e quando cada uma e o Claude gravaram pela última vez | `GET /atualizacoes` |
| `features/rendafixa/` | Tesouro, contas que rendem e cofrinhos, lidos do banco | `GET /renda-fixa`, `POST /renda-fixa/conferidos` |
| `features/gastos/` | entradas, gastos e o que foi guardado, lidos do extrato da conta e do cartão | `GET /gastos`, `POST /gastos/categorias`, `POST /gastos/limites` |
| `features/investimentos/` | quais investimentos entram nas contas do painel | `GET /investimentos`, `POST /investimentos/escolhas` |
| `features/rentabilidade/` | quanto a bolsa, os títulos e os cofrinhos renderam, contra o CDI | `GET /rentabilidade` |
| `features/comparativo/` | o mesmo dinheiro em cada investimento da pessoa e em cada índice | `GET /comparativo` |
| `features/corretora/` | compras e vendas informadas pela corretora, e o que não bate com o painel | `GET /corretora/diferencas` |
| `features/meudia/` | resumo do dia e pontos de atenção | `GET /meu-dia` |
| `features/importacaob3/` | leitura do extrato da B3 | `POST /importacao-b3` |
| `features/detalheativo/` | histórico de um ativo | `GET /ativos/{ticker}` |
| `features/indices/` | Selic, CDI, IPCA, Ibovespa, IBrX 100, IFIX, S&P 500, dólar, euro, bitcoin, ouro e os ativos da carteira | `GET /indices`, `GET /taxas` |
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
- **Importar da B3** de novo não duplica. Um lançamento feito à mão ou vindo da corretora até 7 dias antes da data do extrato é reconhecido como o mesmo, com até 3% de diferença no valor. Para rendimentos, vale também até 7 dias depois.
- **Seed** entra uma única vez, só em banco vazio, tudo ou nada.
- **Evolução** usa o preço de mercado de cada dia, sem descontar rendimentos. Na comparação, cada compra e venda acontece no mesmo dia no índice. Ativo sem preço sai das três linhas.
- **Ganho** de um período é quanto o valor mudou, mais vendas e rendimentos recebidos, menos compras. O % é sobre o que valia antes mais o que foi comprado no período. "Por dia" só conta dias com preço.
- **Atualização automática** (`AtualizacaoAutomatica.kt`): tudo ao ligar e, depois, o que for vencendo. De 5 em 5 minutos o backend confere se algum horário passou, então o que se perdeu com o computador dormindo é recuperado ao acordar. O que falhou tenta de novo em meia hora. Só acontece com o painel ligado. A tela aberta se renova a cada 5 minutos.

  | O quê | Quando |
  |---|---|
  | Preços da bolsa e Ibovespa | de hora em hora, das 10h30 às 18h30, em dias úteis |
  | Banco e corretora: compras, vendas, rendimentos, renda fixa, extrato e cartão | de 3 em 3 horas, das 7h às 22h, todos os dias |
  | Preço do Tesouro | junto com os dois acima, no máximo a cada 4 horas |
  | Índices, CDI, projeções e notícias | ao abrir a página, se o guardado venceu (veja Dados da internet) |

  - **Preços**: grava o de hoje e os pregões que faltam desde o último gravado. Troca só os preços: o resumo escrito pelo Claude continua.
  - **Tesouro**: deixa prontos os preços dos títulos, no máximo a cada 4 horas. O de cada dia sai no dia útil seguinte.
  - **Bancos**: lê um ano de extrato e os investimentos pela Pluggy, que renova os dados uma vez por dia. Rendimentos de ativos da bolsa viram proventos. Não repete o que veio da B3 ou foi lançado à mão com o mesmo valor até 7 dias antes ou depois. O que a pessoa apagar não volta.
- **Compras e vendas da corretora** (`CasarNegocios.kt`) entram sozinhas. A corretora usa a data do negócio e pode partir uma ordem em várias; a B3 usa a da liquidação e mostra uma só. Por isso os negócios do dia são somados e procurados no painel até 7 dias depois, com o preço podendo variar 3%. Só o que falta é lançado. O que a pessoa apagar não volta.
  - Venda sem a compra conhecida não entra. Quantidade diferente da corretora aparece como aviso em Ativos.
- **Renda fixa** (`MontarRendaFixa.kt`): só entra conta que já rendeu. Depósito e retirada nunca contam como ganho.
  - **Conta**: soma os lançamentos "Rendimentos". **Título do Tesouro**: variação do preço publicado pelo Tesouro Nacional, vezes a quantidade de cada dia, dos últimos 12 meses. **Outro título**, ou sem o preço: variação do preço da unidade entre duas leituras do banco, então o ganho começa na primeira.
  - **Cofrinho**: o banco não informa o valor, só os depósitos e retiradas. O valor é calculado pelo CDI, em dias úteis, a partir do primeiro depósito do extrato. No dia que a pessoa conferiu, o saldo passa a ser o que ela viu, e os ganhos de antes ficam.
  - **Taxa do cofrinho** (`taxas_dos_cofrinhos`): o banco também não informa. A pessoa diz quanto do CDI ele rende, a partir de quando e até que valor; o que passa do limite rende 100%. Sem nenhuma taxa, o painel supõe 100% e avisa.
- **Investimento desligado** (`investimentos_desligados`) sai de totais, gráficos, listas, índices, notícias e do que o Claude lê. O filtro fica nas consultas de `CarteiraRepository`, `AtivosRepository` e `RendaFixaRepository`: quem precisa de tudo pede com `comDesligados`, como a conferência de saldo e a gravação de preços. Movimentações e a página do próprio ativo continuam completas. Nada é apagado.
- **Ativos** soma a renda fixa nos ganhos, nos cartões, na lista e na divisão. A evolução é só da bolsa. Na Visão geral, só a rentabilidade inclui a renda fixa.
- **Rentabilidade** (`MontarRentabilidade.kt`): junta o rendimento de cada dia, sobre o que havia no dia, dos últimos 12 meses. Depositar ou resgatar não muda o %.
  - **Entra**: bolsa, títulos e cofrinhos. **Fica de fora**: saldo em conta, o que está desligado e o título que já venceu ou foi vendido por inteiro.
  - **Título do Tesouro**: preço publicado pelo Tesouro Nacional vezes a quantidade de cada dia, que é a de hoje desfazendo as compras e vendas informadas pelo banco. Outro título, como um CDB, conta a partir da primeira leitura.
- **Comparativo** (botão em Ativos): uma simulação, com um depósito só. O back manda quanto cada um rendeu em cada data; valor, percentual do CDI e diferenças são contas da página (`compararDesde`, em `domain/calculadoras.ts`). Todos começam no primeiro dia em que todos os escolhidos têm dados. Ativo da bolsa usa o preço ajustado, com os rendimentos reinvestidos; o título do Tesouro tem 13 meses de preços.
- **Gastos** (`Classificar.kt` e `MontarGastos.kt`): os lançamentos ficam gravados. Cada leitura troca o último ano e mantém o que é mais antigo.
  - **Entrou**: tudo o que chega na conta, mesmo de outro banco da própria pessoa. O que ela manda de volta para esses bancos desconta.
  - **Gastou**: compras na conta e no cartão, na data da compra. Pagar a fatura não conta de novo. Estorno desconta, e compra devolvida por inteiro some.
  - **Guardou**: o que foi para cofrinhos e para a corretora, menos o que voltou. É corretora a instituição que tem ações ou fundos da bolsa. Os gastos feitos nela não aparecem.
  - **Categoria**: a da Pluggy, com correções pelo nome. A que a pessoa escolhe vale para o lugar inteiro, inclusive nas próximas compras.
  - **Contas que se repetem**: valor parecido, do mesmo lugar, uma vez por mês, por três meses seguidos.
- **Status do Claude** marca só o que ele gravou pelo MCP, não o que ele leu. Fica em `atualizacoes_do_claude`.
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
| Ibovespa, IBrX 100 (pelo BRAX11), IFIX (pelo XFIX11), S&P 500 (pelo IVVB11), dólar, euro, ouro (em dólar, convertido) e os ativos da carteira | Yahoo Finance, sem API oficial: pode mudar ou parar | 3 horas |
| Rendimentos da carteira, Tesouro, contas, cofrinhos, extrato e cartão | API da Pluggy, com as contas do Pluggy Passport. Precisa das variáveis `PLUGGY_*` | ao ligar e de 3 em 3 horas, das 7h às 22h |
| Preço diário dos títulos do Tesouro | Tesouro Transparente, um arquivo CSV de uns 13 MB. Só os títulos da pessoa ficam guardados | 4 horas |
| Bitcoin em reais | Mercado Bitcoin | 3 horas |
| Notícias | RSS do InfoMoney, InvestNews e Livecoins | 20 minutos |

A última resposta boa fica no Postgres. Se uma fonte cair, o painel mostra o que tem e avisa; o resto continua.

## Banco da versão antiga

O banco criado pelo backend antigo, em TypeScript, é reconhecido e continua igual (`Migracoes`, em `infrastructure/Banco.kt`). A tabela `metas` ficou nele sem uso.
