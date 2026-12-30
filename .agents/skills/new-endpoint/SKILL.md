---
name: new-endpoint
description: Use ao criar uma rota ou ferramenta MCP, ou ao alterar o contrato de uma existente (caminho, método HTTP, campos, filtros, status ou permissão).
---

# Criar ou alterar rota ou ferramenta

As convenções estão em `backend/docs/IA.md`. Aqui ficam o roteiro e o que costuma passar despercebido.

## Antes de implementar

1. Veja em `docs/CONTEXTO.md` se já existe algo parecido.
2. Defina o contrato e quem usa: a página, o Claude ou os dois.
3. Copie a forma de `features/operacoes`. Se o banco também muda, siga `database-change` primeiro.

## Exemplo

```kotlin
// controller
@PostMapping
@ResponseStatus(HttpStatus.CREATED)
fun registrar(@Valid @RequestBody op: NovaOperacao) = Criado(operacoes.registrar(op))

// ferramentas: mesmo DTO e mesmo service
ferramenta<Numero>(
    "excluir_operacao", "Apaga uma compra ou venda lançada por engano. Confirme com a pessoa antes.", soLe = false, apaga = true,
    "id" to numero(),
) { operacoes.excluir(it.id); mapOf("excluida" to it.id) }
```

## O que conferir

- **Validação**: as anotações do DTO só valem na API com `@Valid`. No MCP, a `Entrada` já valida.
- **Resposta que pode ser nula**: o corpo precisa ser um JSON válido. Veja `FocusController` e `RespostaComparacao`.
- **Tamanho**: o `Porteiro` limita o corpo a 200 KB; só `/importacao-b3` aceita 10 MB.
- **MCP**: `soLe` e `apaga` dizem ao Claude o risco da ferramenta. Todo campo do DTO que ele pode preencher precisa estar descrito, com `.opcional()` quando for o caso.
- **Frontend**: a chamada fica em `frontend/src/infrastructure/painel.api.ts` e o tipo em `frontend/src/domain/modelos.ts`.
- **Documentação**: atualize a tabela de rotas ou de ferramentas em `docs/CONTEXTO.md`.

## Validação

- Sucesso, com status e corpo, e o que ficou gravado.
- Entrada inválida: 400, com o nome do campo na mensagem, e nada gravado.
- Ferramenta MCP: caso no `McpTest`, que também confere a lista de ferramentas.

Referências: `ApiTest` e `McpTest`. Para concluir, siga `pre-commit-validation`.
