# Regras gerais

Valem para o repositório inteiro, para pessoas e para IA.

## Arquitetura

### Backend: Vertical Slice Architecture

- `features/`: uma pasta por área de negócio, com as camadas dela dentro.
- `infrastructure/`: banco, cache e busca de dados na internet.
- `common/`: o que é realmente compartilhado, como validação e tratamento de erros.
- `mcp/`: o servidor MCP, usado pelo Claude.

Responsabilidades dentro da feature:

- **Controller** recebe, valida a entrada e delega. Não contém regra de negócio.
- **Ferramentas** faz o mesmo papel para o Claude, pelo MCP. Usa os mesmos services e as mesmas validações da API.
- **Service** contém a regra de negócio.
- **Repository** é o único que acessa o banco.
- **DTO** é o formato do que entra e do que sai.

A internet só é acessada por `infrastructure/Fontes.kt`, que guarda a última resposta boa, e por `infrastructure/Pluggy.kt`, que não guarda nada.

### Frontend: camadas por responsabilidade

- `domain/`: modelos e cálculos, sem React e sem rede.
- `application/`: hooks que coordenam a tela.
- `infrastructure/`: chamadas à API e preferências.
- `presentation/`: layout, páginas, componentes, formatação e estilo.

Para trocar o visual, refaça só `presentation/`. As cores ficam no topo de `estilo.css`.

## Segurança

O repositório lida com dados financeiros de uma pessoa. Estas regras valem para todo código novo ou alterado:

- **Nada pessoal no git**: carteira (`*.local.json`), `.env`, extratos, backups, ativos e preços reais. O `.githooks/pre-commit` barra esses casos. Exemplos usam valores inventados.
- **Acesso só deste computador**: ainda não há login. O `Porteiro`, em `common/Http.kt`, recusa qualquer outra origem. Não o afrouxe nem publique o painel na internet sem criar autenticação antes.
- **Só passa o que é conhecido**: valide toda entrada, da API, do MCP, da seed e dos arquivos. Texto vindo da internet também é entrada: link de notícia só vale se for `https` do próprio site.
- **Limite o abuso**: pedidos e arquivos têm tamanho máximo.
- **Nada sai sem precisar**: as fontes externas recebem só o código do ativo, nunca quantidade nem valor. Os endereços são fixos no código. A Pluggy recebe só as chaves da pessoa, os códigos das conexões e o período; do que ela devolve, o painel grava compras, vendas e rendimentos, renda fixa, saldo das contas que rendem, movimentos de cofrinhos, uso do cartão e o extrato (data, descrição, valor e categoria), e descarta o resto. Nada disso vai para o log nem para o MCP.
- **SQL só com parâmetros**: nunca monte consulta com texto que veio de fora.
- **Erros sem detalhe interno**: a resposta explica o que a pessoa pode corrigir; o resto vai para o log, sem dado da carteira.
- Se a verificação de segurança falhar ou der erro, negue o acesso.
- Variável nova entra no `.env.example` sem valor real.

O painel **não executa ordens e não recomenda investimentos**. Nenhum texto da tela ou do MCP diz o que comprar ou vender.

## Boas práticas de programação

- **Simplicidade (KISS e YAGNI)**: faça o que o problema pede hoje, sem abstração ou opção "para o futuro".
- **Responsabilidade única**: cada classe e função tem um só motivo para mudar.
- **Sem duplicação (DRY)**: cada regra de negócio existe em um só lugar. Código parecido por coincidência não precisa ser unificado.
- **Conta em função pura**: cálculo recebe dados e devolve o resultado, sem banco nem rede. Exemplos: `montarPainel` no backend e `domain/` no frontend.
- **Não invente número**: se faltar preço ou taxa, devolva `null` e avise na tela.
- **Nomes claros**: o nome diz a intenção. Comentário explica o porquê, não o quê.
- **Erros explícitos**: não engula exceções. Trate o erro ou deixe subir para o `TratadorDeErros`.
- **Idioma**: código, mensagens e documentação em português. Ficam em inglês os nomes de camada (`Controller`, `Service`, `Repository`, `dto`) e os termos das bibliotecas.
- **Consistência**: siga o padrão do código ao redor.

## Git

### Branches

- Todo trabalho novo começa em uma branch nova, criada a partir da `main` atualizada.
- Nunca faça commit nem push direto na `main`. A mudança entra por PR.
- Ajustes em um PR ainda aberto continuam na branch dele.

### Conventional Commits

Commits seguem o [Conventional Commits 1.0.0](https://www.conventionalcommits.org/pt-br/v1.0.0/). As branches usam os mesmos tipos.

| | Formato | Exemplo |
|---|---|---|
| Branch | `tipo/descricao-curta` | `fix/venda-sem-saldo` |
| Commit e título do PR | `tipo(escopo opcional): descrição` | `fix(operacoes): recusa venda sem saldo` |

| Tipo | Quando usar |
|---|---|
| `feat` | funcionalidade nova |
| `fix` | correção de bug |
| `docs` | só documentação |
| `refactor` | mudança interna, sem alterar comportamento |
| `perf` | ganho de desempenho |
| `test` | só testes |
| `style` | só formatação |
| `build` | dependências e build |
| `ci` | pipelines |
| `chore` | manutenção que não cabe nos demais |
| `revert` | desfaz um commit anterior |

- Tipo em minúsculas; descrição em português. Na branch, use minúsculas, hífens e nenhum acento.
- Mudança incompatível leva `!` antes dos dois-pontos ou o rodapé `BREAKING CHANGE: descrição`.
- Um assunto por commit e por PR. A descrição do PR segue o [modelo](../.github/pull_request_template.md).
