---
name: spring-boot
description: Use ao escrever, mover ou refatorar código Kotlin em backend/ (controller, service, repository, DTO, ferramenta MCP, fonte externa ou teste), ou ao decidir em que camada ou pacote algo fica.
---

# Código do backend

Aqui ficam as decisões de estrutura e o que copiar ou não do código atual. Antes de escrever, carregue também:

- `backend/docs/IA.md`, sempre: convenções, comandos e cuidados.
- A skill `new-endpoint`, se a tarefa cria ou muda uma rota ou ferramenta MCP.
- A skill `database-change`, se a tarefa muda o banco.

## Onde colocar

| O que é | Onde fica (em `painel`) |
|---|---|
| Regra de negócio, conta e transação | `features.<nome>.service` |
| SQL e tipo de linha do banco (`LinhaOperacao`) | `features.<nome>.repository` |
| Formato do que entra e sai | `features.<nome>.dto` |
| Rota HTTP | `features.<nome>.controller` |
| Ferramenta do Claude | `features.<nome>.ferramentas` |
| Leitura de uma resposta externa (`lerYahoo`, `lerRss`) | `service` da feature que a usa |
| Cache, transação e acesso à internet | `infrastructure` |
| Validação, erros e números usados por várias features | `common` |
| Algo usado por uma feature só | dentro dela, mesmo que pareça genérico |

`features` usa `infrastructure`, `common` e `mcp`. O sentido contrário não existe: não crie. Dentro da feature, `controller` e `ferramentas` usam `service`, que usa `repository`; todos podem usar `dto`.

## Forma de um service

```kotlin
@Service
class ProventosService(private val repositorio: ProventosRepository, private val ativos: AtivosService, private val escrita: Escrita) {
    fun registrar(p: NovoProvento): Int = escrita.umaPorVez {
        val centavos = paraCentavos(p.valor)
        if (repositorio.existe(p.data, p.ticker, p.tipo, centavos)) throw ErroDePedido("Este provento já está registrado.")
        ativos.garantir(p.ticker)
        repositorio.inserir(p.data, p.ticker, p.tipo, centavos)
    }
}
```

## O que copiar

| Para | Copie de | Não copie |
|---|---|---|
| Feature completa, com MCP | `features/operacoes` | |
| Conta em função pura | `montarPainel`, `calcularSaldos`, `montarMeuDia` | |
| Fonte externa com cache | `FocusService` | |
| Usar dados de outra feature | `OperacoesService`, que chama `CarteiraService` | `ComparacaoService`, `MeuDiaService` e `DetalheAtivoService`, que usam o repository de outra feature |

A última coluna é dívida conhecida. Não a corrija junto com outra mudança.

## Armadilhas

- **`painel.Painel` e `carteira.dto.Painel`** têm o mesmo nome: a primeira é a aplicação. O mesmo vale para `classificar`, em `ativos` e em `noticias`. Confira o import.
- **Função de arquivo entra por import**, como `nivelEm` e `existe`. Ao mover, atualize também os testes.
- **Validação em `data class`** precisa de `@field:`. Em item de lista, a anotação vai no tipo: `List<@Valid NovaCotacao>`.
- **`Integracao.Ligado`** cria `IndicesService`, `FocusService` e `NoticiasService` à mão. Mudou o construtor? Atualize lá.

Para concluir, siga `pre-commit-validation`.
