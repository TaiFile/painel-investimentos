# Guia para IA: backend

Leia antes o [guia geral de IA](../../docs/IA.md) e as [regras gerais](../../docs/REGRAS_GERAIS.md).

Kotlin, Spring Boot e Postgres, com Java 21 e Maven.

## Verificação

Na raiz do repositório, com o Docker ligado:

```bash
./testar.sh unit
./testar.sh integracao
```

Só os unitários do backend, sem Docker: `cd backend && mvn test -DexcludedGroups=integracao`. Uma classe só: acrescente `-Dtest=NomeDaClasse`.

## Estrutura de uma feature

```
features/<nome>/
├── controller/     # HTTP
├── dto/            # o que entra e o que sai
├── ferramentas/    # MCP, só nas que o Claude usa
├── repository/     # SQL e os tipos de linha do banco
└── service/        # regra de negócio e contas
```

Crie só as pastas de que a feature precisa. O pacote acompanha a pasta: `painel.features.operacoes.service`.

## Convenções

- **Injeção**: por construtor, com `private val`.
- **DTO**: `data class`, com Jakarta Validation em `@field:` e `@Valid` no controller. Código de ativo usa `@Ticker` com `EmMaiusculas`; valor em reais usa `@Dinheiro`.
- **Entrada fora do HTTP** (MCP e seed): passa por `Entrada.ler`, que aplica as mesmas validações.
- **Banco**: `JdbcClient`, sempre com parâmetros. Não há JPA.
- **Escrita com mais de um passo**: dentro de `escrita.umaPorVez { }`, que é a transação e a fila. Entra tudo ou nada.
- **Saldo**: depois de mexer em operações, chame `carteira.conferirSaldos()` na mesma transação.
- **Dinheiro**: centavos em `Long` no banco; `paraCentavos` e `paraReais` convertem.
- **Data de hoje**: use o `Clock` injetado.
- **Erro que a pessoa pode corrigir**: lance `ErroDePedido`, que vira HTTP 400. O `TratadorDeErros` formata a resposta.
- **Internet**: `Fontes.comCache`, nunca um cliente HTTP na feature.

## Testes

Quando criar: veja o [guia de testes](../../docs/TESTES.md).

- **Unitário**: em `painel/unit`, sem Spring. Exemplo: `SaldosTest`.
- **Integração**: em `painel/integracao`, estendendo `Integracao`, que sobe a API com Postgres e `InternetFalsa` e limpa o banco antes de cada teste. Exemplo: `ApiTest`.

## Cuidados

- O prefixo `/api` vem do `context-path`. Não o repita nos controllers.
- Enum que vai para o JSON ou para o banco tem o texto em `texto`. Não mude esse texto sem migração.
- `Lancamento.base`, em `importacaob3/dto`, está gravado no banco e não pode mudar de formato.
- As chaves de `Fontes.comCache` guardam JSON no banco. Se o formato mudar, o cache é buscado de novo.
- O modo MCP (`application-mcp.yml`) não roda migrações nem seed e usa o stdout só para o protocolo: não imprima nada nele.
